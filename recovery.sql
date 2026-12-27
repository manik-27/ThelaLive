create table recovery_codes (
  owner uuid not null references users(id) on delete cascade,
  fingerprint text primary key,
  expires bigint not null
);
create index recovery_owner on recovery_codes(owner);
