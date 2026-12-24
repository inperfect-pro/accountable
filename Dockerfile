# syntax=docker/dockerfile:1
# The app as Render runs it: the backend with the built frontend inside. See Hosting in docs/specs/platform.md.

FROM node:26-slim AS frontend
WORKDIR /src
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
# Without scripts: the only one sets up git hooks.
RUN npm ci --ignore-scripts
COPY frontend frontend
RUN npm run build --workspace frontend

FROM eclipse-temurin:25-jdk AS backend
WORKDIR /src/backend
COPY backend .
COPY --from=frontend /src/frontend/dist ../frontend/dist
RUN java -jar gradle/wrapper/gradle-wrapper.jar --no-daemon --quiet bootJar
# Unpacked, as the start-up cache needs it.
RUN java -Djarmode=tools -jar build/libs/accountable.jar extract --destination /app

# The training run and the app must use the same Java and the same options, or Java ignores the cache.
FROM eclipse-temurin:25-jre AS java
WORKDIR /app
COPY --from=backend /app .
# For 0.1 CPU and 512 MB: the quick compiler only, the simplest garbage collector and a small heap.
RUN echo "-XX:TieredStopAtLevel=1 -XX:+UseSerialGC -Xmx256m" > java.options

# Runs the app once, on a database that is thrown away, so that Java can save what it loaded.
FROM postgres:17 AS training
COPY --from=java /opt/java/openjdk /opt/java/openjdk
COPY --from=java --chown=postgres /app /app
WORKDIR /app
USER postgres
RUN <<'EOF' bash
set -eu
initdb --pgdata /tmp/db --auth trust > /dev/null
pg_ctl --pgdata /tmp/db --wait --log /tmp/db.log start
export SPRING_PROFILES_ACTIVE=local DATABASE_URL=postgresql://postgres:local@127.0.0.1:5432/postgres
/opt/java/openjdk/bin/java @java.options -XX:AOTCacheOutput=app.aot -jar accountable.jar &
app=$!

ask() {
  exec 3<> /dev/tcp/127.0.0.1/8000 || return 1
  printf 'GET %s HTTP/1.1\r\nHost: localhost\r\nAuthorization: Bearer local-00000000-0000-4000-8000-000000000001\r\nConnection: close\r\n\r\n' "$1" >&3
  head -1 <&3 | grep -q ' 200'
}
until ask /health 2> /dev/null; do kill -0 $app; sleep 1; done
for path in / /config.json /api/me /api/dashboard /api/pipeline /api/deals /api/contacts /api/organizations '/api/search?q=a'; do ask "$path"; done

# Java saves the cache when it stops.
kill $app
wait $app || true
test -s app.aot
EOF

FROM java
COPY --from=training --chown=root /app/app.aot .
# Fails the build if Java can't use the cache, which it would otherwise only be slower without.
RUN java @java.options -XX:AOTCache=app.aot -XX:AOTMode=on -cp accountable.jar -version
RUN useradd --system --no-create-home app
USER app
ENTRYPOINT ["java", "@java.options", "-XX:AOTCache=app.aot", "-jar", "accountable.jar"]
