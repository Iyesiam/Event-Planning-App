-- Gather: organisers, events with their agenda, speakers and ticket types,
-- registrations (tickets with a QR key) and check-in at the door.
-- Times are stored in UTC (DATETIME); the API speaks ISO 8601.

-- Photos (event covers, speakers, organiser logos), uploaded one at a time and
-- claimed by the record that uses them; unclaimed ones are removed after a day
CREATE TABLE uploads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_key CHAR(32) NOT NULL,
  claim_token_hash CHAR(64) NOT NULL,
  storage_file VARCHAR(120) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attached_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_uploads_public_key (public_key),
  KEY idx_uploads_unattached (attached_at, created_at),
  CONSTRAINT fk_uploads_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per account that applied to organise. Approving gives the account
-- the organiser role; rejecting or suspending takes it away. One account
-- stays one account: an organiser still registers for events as an attendee.
CREATE TABLE organisers (
  user_id BIGINT UNSIGNED NOT NULL,
  organisation_name VARCHAR(160) NOT NULL,
  about VARCHAR(1000) NULL,
  website VARCHAR(255) NULL,
  phone VARCHAR(20) NULL,
  logo_upload_id BIGINT UNSIGNED NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  decision_note VARCHAR(500) NULL,
  decided_by BIGINT UNSIGNED NULL,
  decided_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_organisers_status (status, created_at),
  CONSTRAINT fk_organisers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_organisers_logo FOREIGN KEY (logo_upload_id) REFERENCES uploads(id) ON DELETE SET NULL,
  CONSTRAINT fk_organisers_decider FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_organisers_status CHECK (status IN ('pending', 'approved', 'rejected', 'suspended'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kept by the admins; `icon` is a Font Awesome-style name the apps draw in a circle
CREATE TABLE event_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'calendar',
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO event_categories (name, icon, sort_order) VALUES
  ('Conference', 'microphone', 1),
  ('Workshop', 'screwdriver-wrench', 2),
  ('Meetup', 'people-group', 3),
  ('Training', 'graduation-cap', 4),
  ('Music & culture', 'music', 5),
  ('Sport', 'futbol', 6),
  ('Community', 'hand-holding-heart', 7),
  ('Business', 'briefcase', 8);

-- An event belongs to the organiser who created it. "Finished" is not a
-- status: it is read from ends_at. Draft and cancelled events are not public.
CREATE TABLE events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  organiser_id BIGINT UNSIGNED NOT NULL,
  slug VARCHAR(120) NOT NULL,
  title VARCHAR(160) NOT NULL,
  summary VARCHAR(300) NULL,
  description TEXT NULL,
  category_id BIGINT UNSIGNED NULL,
  cover_upload_id BIGINT UNSIGNED NULL,
  venue_name VARCHAR(160) NULL,
  venue_address VARCHAR(255) NULL,
  latitude DECIMAL(9,6) NULL,
  longitude DECIMAL(9,6) NULL,
  online_link VARCHAR(500) NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  registration_closes_at DATETIME NULL,
  -- the most people the event takes in all (each ticket type may have its own limit too); NULL = no limit
  capacity INT UNSIGNED NULL,
  currency CHAR(3) NOT NULL DEFAULT 'RWF',
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  -- unlisted: published and open by its link, but not in the public list
  is_listed TINYINT(1) NOT NULL DEFAULT 1,
  cancel_reason VARCHAR(500) NULL,
  published_at DATETIME NULL,
  cancelled_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_slug (slug),
  KEY idx_events_public (status, is_listed, deleted_at, starts_at),
  KEY idx_events_organiser (organiser_id, deleted_at, starts_at),
  CONSTRAINT fk_events_organiser FOREIGN KEY (organiser_id) REFERENCES users(id),
  CONSTRAINT fk_events_category FOREIGN KEY (category_id) REFERENCES event_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_events_cover FOREIGN KEY (cover_upload_id) REFERENCES uploads(id) ON DELETE SET NULL,
  CONSTRAINT chk_events_status CHECK (status IN ('draft', 'published', 'cancelled')),
  CONSTRAINT chk_events_times CHECK (ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What people register for: free (price 0) or paid. quantity NULL = no limit
-- of its own. A ticket type that already has registrations is hidden, not deleted.
CREATE TABLE event_ticket_types (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(300) NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  quantity INT UNSIGNED NULL,
  sales_start_at DATETIME NULL,
  sales_end_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_ticket_types_event (event_id, deleted_at, sort_order),
  CONSTRAINT fk_ticket_types_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT chk_ticket_types_price CHECK (price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Speakers are records of the event (one page each in the apps), linked to sessions
CREATE TABLE event_speakers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  job_title VARCHAR(160) NULL,
  organisation VARCHAR(160) NULL,
  bio VARCHAR(2000) NULL,
  photo_upload_id BIGINT UNSIGNED NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_speakers_event (event_id, sort_order),
  CONSTRAINT fk_speakers_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_speakers_photo FOREIGN KEY (photo_upload_id) REFERENCES uploads(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The agenda. capacity: how many the room takes (for the live "how full" view); NULL = no limit
CREATE TABLE event_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(2000) NULL,
  room VARCHAR(100) NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  capacity INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sessions_event (event_id, starts_at),
  CONSTRAINT fk_sessions_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT chk_sessions_times CHECK (ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE event_session_speakers (
  session_id BIGINT UNSIGNED NOT NULL,
  speaker_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (session_id, speaker_id),
  CONSTRAINT fk_ess_session FOREIGN KEY (session_id) REFERENCES event_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_ess_speaker FOREIGN KEY (speaker_id) REFERENCES event_speakers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Door helpers: accounts an organiser added to one event to check people in there
CREATE TABLE event_helpers (
  event_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  added_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, user_id),
  KEY idx_helpers_user (user_id),
  CONSTRAINT fk_helpers_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_helpers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_helpers_adder FOREIGN KEY (added_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One registration per person per event (a cancelled one is reopened when
-- they register again). It keeps the price and currency it was taken at.
-- ticket_key is the QR code: 32 random characters, shown only to its owner
-- and read at the door. payment_status: not_required (free), unpaid, paid, refunded.
CREATE TABLE registrations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  ticket_type_id BIGINT UNSIGNED NOT NULL,
  ticket_key CHAR(32) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'registered',
  attendee_name VARCHAR(191) NOT NULL,
  attendee_email VARCHAR(191) NOT NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'RWF',
  payment_status VARCHAR(20) NOT NULL DEFAULT 'not_required',
  payment_note VARCHAR(255) NULL,
  paid_at DATETIME NULL,
  checked_in_at DATETIME NULL,
  checked_in_by BIGINT UNSIGNED NULL,
  cancelled_at DATETIME NULL,
  cancelled_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_registrations_person (event_id, user_id),
  UNIQUE KEY uq_registrations_ticket_key (ticket_key),
  KEY idx_registrations_user (user_id, created_at),
  KEY idx_registrations_event_status (event_id, status, created_at),
  KEY idx_registrations_ticket_type (ticket_type_id, status),
  CONSTRAINT fk_registrations_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_registrations_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_registrations_ticket_type FOREIGN KEY (ticket_type_id) REFERENCES event_ticket_types(id),
  CONSTRAINT fk_registrations_checker FOREIGN KEY (checked_in_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_registrations_status CHECK (status IN ('registered', 'waitlisted', 'cancelled')),
  CONSTRAINT chk_registrations_payment CHECK (payment_status IN ('not_required', 'unpaid', 'paid', 'refunded'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who came into which session (the event's own check-in is on the registration)
CREATE TABLE session_checkins (
  registration_id BIGINT UNSIGNED NOT NULL,
  session_id BIGINT UNSIGNED NOT NULL,
  checked_in_at DATETIME NOT NULL,
  checked_in_by BIGINT UNSIGNED NULL,
  PRIMARY KEY (registration_id, session_id),
  KEY idx_session_checkins_session (session_id, checked_in_at),
  CONSTRAINT fk_sc_registration FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE,
  CONSTRAINT fk_sc_session FOREIGN KEY (session_id) REFERENCES event_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_sc_checker FOREIGN KEY (checked_in_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
