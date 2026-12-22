-- A database as the Python backend wrote it: its own table definitions and a few rows of sample data.
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE organizations (
	id INTEGER NOT NULL, 
	name VARCHAR NOT NULL, 
	website VARCHAR, 
	industry VARCHAR, 
	notes TEXT, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id)
);
INSERT INTO organizations VALUES(1,'Harbor Logistics','harborlogistics.example','Logistics','Three warehouses on the east side of the port.','2026-12-22 12:26:36.590976','2026-12-22 12:26:36.590976');
INSERT INTO organizations VALUES(2,'Pinecrest Health','pinecresthealth.example','Healthcare','Regional clinic group.','2026-12-22 12:26:36.592900','2026-12-22 12:26:36.592900');
INSERT INTO organizations VALUES(12,'Lumen Energy','lumenenergy.example','Energy',NULL,'2026-12-22 12:26:36.595072','2026-12-22 12:26:36.595072');
INSERT INTO organizations VALUES(13,'Cobalt Retail','cobaltretail.example','Retail',NULL,'2026-12-22 12:26:36.595263','2026-12-22 12:26:36.595263');
CREATE TABLE contacts (
	id INTEGER NOT NULL, 
	name VARCHAR NOT NULL, 
	email VARCHAR, 
	phone VARCHAR, 
	job_title VARCHAR, 
	organization_id INTEGER, 
	status VARCHAR NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(organization_id) REFERENCES organizations (id) ON DELETE SET NULL, 
	CONSTRAINT contact_status CHECK (status IN ('lead', 'qualified', 'customer'))
);
INSERT INTO contacts VALUES(1,'Priya Raman','priya@harborlogistics.example','(555) 0100-1000','Operations director',1,'customer','2026-12-22 12:26:36.596391','2026-12-22 12:26:36.596391');
INSERT INTO contacts VALUES(2,'Owen Castillo','owen@harborlogistics.example','(555) 0101-1137','Warehouse manager',1,'qualified','2026-12-22 12:26:36.597236','2026-12-22 12:26:36.597236');
INSERT INTO contacts VALUES(3,'Sam Okafor','sam@pinecresthealth.example','(555) 0102-1274','Practice manager',2,'lead','2026-12-22 12:26:36.597440','2026-12-22 12:26:36.597440');
INSERT INTO contacts VALUES(4,'Hannah Weiss','hannah@pinecresthealth.example','(555) 0103-1411','IT lead',2,'lead','2026-12-22 12:26:36.597600','2026-12-22 12:26:36.597600');
INSERT INTO contacts VALUES(26,'Anton Novak','anton@lumenenergy.example','(555) 0125-4425','Engineer',12,'lead','2026-12-22 12:26:36.600599','2026-12-22 12:26:36.600599');
INSERT INTO contacts VALUES(28,'Daniel Brooks','daniel@cobaltretail.example','(555) 0127-4699','Finance manager',13,'lead','2026-12-22 12:26:36.600856','2026-12-22 12:26:36.600856');
CREATE TABLE deals (
	id INTEGER NOT NULL, 
	name VARCHAR NOT NULL, 
	organization_id INTEGER, 
	contact_id INTEGER, 
	stage VARCHAR NOT NULL, 
	value_cents BIGINT NOT NULL, 
	probability INTEGER NOT NULL, 
	close_date DATE NOT NULL, 
	position FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(organization_id) REFERENCES organizations (id) ON DELETE SET NULL, 
	FOREIGN KEY(contact_id) REFERENCES contacts (id) ON DELETE SET NULL, 
	CONSTRAINT deal_stage CHECK (stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')), 
	CONSTRAINT deal_probability CHECK (probability BETWEEN 0 AND 100), 
	CONSTRAINT deal_value CHECK (value_cents >= 0)
);
INSERT INTO deals VALUES(1,'Intake forms',2,4,'lost',240000,0,'2026-01-26',0.0,'2025-12-07 08:30:00.000000','2026-01-26 13:05:00.000000');
INSERT INTO deals VALUES(2,'Loyalty cards',13,28,'lost',620000,0,'2026-03-17',-1024.0,'2026-02-15 08:30:00.000000','2026-03-17 13:05:00.000000');
INSERT INTO deals VALUES(3,'Grid forecasting',12,26,'lost',8800000,0,'2026-05-06',-2048.0,'2026-03-07 08:30:00.000000','2026-05-06 12:05:00.000000');
CREATE TABLE activities (
	id INTEGER NOT NULL, 
	type VARCHAR NOT NULL, 
	contact_id INTEGER, 
	deal_id INTEGER, 
	description TEXT NOT NULL, 
	happened_at DATETIME NOT NULL, 
	follow_up_date DATE, 
	done BOOLEAN NOT NULL, 
	from_stage VARCHAR, 
	to_stage VARCHAR, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(contact_id) REFERENCES contacts (id) ON DELETE CASCADE, 
	FOREIGN KEY(deal_id) REFERENCES deals (id) ON DELETE CASCADE, 
	CONSTRAINT activity_type CHECK (type IN ('note', 'call', 'email', 'stage_change')), 
	CONSTRAINT activity_of_one_record CHECK (contact_id IS NOT NULL AND deal_id IS NULL OR contact_id IS NULL AND deal_id IS NOT NULL)
);
INSERT INTO activities VALUES(1,'stage_change',NULL,1,'Moved from New to Lost','2026-01-26 13:05:00.000000',NULL,0,'new','lost','2026-12-22 12:26:36.604477','2026-12-22 12:26:36.604477');
INSERT INTO activities VALUES(2,'stage_change',NULL,2,'Moved from Qualified to Lost','2026-03-17 13:05:00.000000',NULL,0,'qualified','lost','2026-12-22 12:26:36.605415','2026-12-22 12:26:36.605415');
INSERT INTO activities VALUES(3,'stage_change',NULL,3,'Moved from Proposal to Negotiation','2026-04-06 12:05:00.000000',NULL,0,'proposal','negotiation','2026-12-22 12:26:36.605943','2026-12-22 12:26:36.605943');
INSERT INTO activities VALUES(4,'stage_change',NULL,3,'Moved from Negotiation to Lost','2026-05-06 12:05:00.000000',NULL,0,'negotiation','lost','2026-12-22 12:26:36.606386','2026-12-22 12:26:36.606386');
INSERT INTO activities VALUES(56,'call',1,NULL,'Call back about renewal terms','2026-12-14 10:10:00.000000','2026-12-18',0,NULL,NULL,'2026-12-22 12:26:36.629091','2026-12-22 12:26:36.629091');
INSERT INTO activities VALUES(62,'call',3,NULL,'Introductory call','2026-12-19 09:00:00.000000','2026-12-24',0,NULL,NULL,'2026-12-22 12:26:36.631369','2026-12-22 12:26:36.631369');
INSERT INTO activities VALUES(70,'call',1,NULL,'Wants two-year pricing on the warehouse renewal.','2026-12-22 08:15:00.000000',NULL,0,NULL,NULL,'2026-12-22 12:26:36.633365','2026-12-22 12:26:36.633365');
INSERT INTO activities VALUES(72,'call',3,NULL,'Intro call booked for Tuesday.','2026-12-19 09:05:00.000000',NULL,0,NULL,NULL,'2026-12-22 12:26:36.633930','2026-12-22 12:26:36.633930');
CREATE INDEX ix_organizations_industry ON organizations (industry);
CREATE INDEX ix_organizations_website ON organizations (website);
CREATE INDEX ix_organizations_name ON organizations (name);
CREATE INDEX ix_contacts_name ON contacts (name);
CREATE INDEX ix_contacts_organization_id ON contacts (organization_id);
CREATE INDEX ix_contacts_email ON contacts (email);
CREATE INDEX ix_contacts_status ON contacts (status);
CREATE INDEX ix_contacts_job_title ON contacts (job_title);
CREATE INDEX ix_contacts_phone ON contacts (phone);
CREATE INDEX ix_deals_organization_id ON deals (organization_id);
CREATE INDEX ix_deals_value_cents ON deals (value_cents);
CREATE INDEX ix_deals_stage_position ON deals (stage, position);
CREATE INDEX ix_deals_probability ON deals (probability);
CREATE INDEX ix_deals_contact_id ON deals (contact_id);
CREATE INDEX ix_deals_close_date ON deals (close_date);
CREATE INDEX ix_deals_name ON deals (name);
CREATE INDEX ix_deals_stage ON deals (stage);
CREATE INDEX ix_activities_deal_id ON activities (deal_id);
CREATE INDEX ix_activities_follow_up ON activities (follow_up_date, done);
CREATE INDEX ix_activities_happened_at ON activities (happened_at);
CREATE INDEX ix_activities_contact_id ON activities (contact_id);
COMMIT;
