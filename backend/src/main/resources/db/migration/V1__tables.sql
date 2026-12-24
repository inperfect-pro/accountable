SET LOCAL search_path = public;
CREATE TABLE users (
    id uuid PRIMARY KEY,
    email text NOT NULL
);

CREATE TABLE organizations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    created_by uuid NOT NULL REFERENCES users,
    updated_by uuid NOT NULL REFERENCES users,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    name text NOT NULL,
    website text,
    industry text,
    notes text
);
CREATE INDEX ix_organizations_name ON organizations (name);
CREATE INDEX ix_organizations_website ON organizations (website);
CREATE INDEX ix_organizations_industry ON organizations (industry);
CREATE INDEX ix_organizations_created_by ON organizations (created_by);
CREATE INDEX ix_organizations_updated_by ON organizations (updated_by);

CREATE TABLE contacts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    created_by uuid NOT NULL REFERENCES users,
    updated_by uuid NOT NULL REFERENCES users,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    name text NOT NULL,
    email text,
    phone text,
    job_title text,
    organization_id bigint REFERENCES organizations ON DELETE SET NULL,
    status text NOT NULL CHECK (status IN ('lead', 'qualified', 'customer'))
);
CREATE INDEX ix_contacts_name ON contacts (name);
CREATE INDEX ix_contacts_email ON contacts (email);
CREATE INDEX ix_contacts_phone ON contacts (phone);
CREATE INDEX ix_contacts_job_title ON contacts (job_title);
CREATE INDEX ix_contacts_organization_id ON contacts (organization_id);
CREATE INDEX ix_contacts_status ON contacts (status);
CREATE INDEX ix_contacts_created_by ON contacts (created_by);
CREATE INDEX ix_contacts_updated_by ON contacts (updated_by);

CREATE TABLE deals (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    created_by uuid NOT NULL REFERENCES users,
    updated_by uuid NOT NULL REFERENCES users,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    name text NOT NULL,
    organization_id bigint REFERENCES organizations ON DELETE SET NULL,
    contact_id bigint REFERENCES contacts ON DELETE SET NULL,
    stage text NOT NULL CHECK (stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')),
    value_cents bigint NOT NULL CHECK (value_cents >= 0),
    probability integer NOT NULL CHECK (probability BETWEEN 0 AND 100),
    close_date date NOT NULL,
    position double precision NOT NULL
);
CREATE INDEX ix_deals_name ON deals (name);
CREATE INDEX ix_deals_organization_id ON deals (organization_id);
CREATE INDEX ix_deals_contact_id ON deals (contact_id);
CREATE INDEX ix_deals_stage ON deals (stage);
CREATE INDEX ix_deals_value_cents ON deals (value_cents);
CREATE INDEX ix_deals_probability ON deals (probability);
CREATE INDEX ix_deals_close_date ON deals (close_date);
CREATE INDEX ix_deals_created_by ON deals (created_by);
CREATE INDEX ix_deals_updated_by ON deals (updated_by);

CREATE TABLE activities (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    created_by uuid NOT NULL REFERENCES users,
    updated_by uuid NOT NULL REFERENCES users,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    type text NOT NULL CHECK (type IN ('note', 'call', 'email', 'stage_change')),
    contact_id bigint REFERENCES contacts ON DELETE CASCADE,
    deal_id bigint REFERENCES deals ON DELETE CASCADE,
    description text NOT NULL,
    happened_at timestamptz NOT NULL,
    follow_up_date date,
    done boolean NOT NULL,
    from_stage text,
    to_stage text,
    CHECK (num_nonnulls(contact_id, deal_id) = 1)
);
CREATE INDEX ix_activities_contact_id ON activities (contact_id);
CREATE INDEX ix_activities_deal_id ON activities (deal_id);
CREATE INDEX ix_activities_happened_at ON activities (happened_at);
CREATE INDEX ix_activities_created_by ON activities (created_by);
CREATE INDEX ix_activities_updated_by ON activities (updated_by);

CREATE INDEX ix_deals_stage_position ON deals (stage, position);
CREATE INDEX ix_deals_expected ON deals ((value_cents * probability::bigint));
CREATE INDEX ix_activities_follow_up ON activities (follow_up_date, done);
