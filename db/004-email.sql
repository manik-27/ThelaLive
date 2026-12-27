alter table users add column email_verified boolean not null default false;
create table email_links (
  fingerprint text primary key,
  owner uuid not null references users on delete cascade,
  email text not null,
  purpose text not null check(purpose in ('verify','reset')),
  expires bigint not null
);
create index email_links_owner on email_links(owner);
create index email_links_expiry on email_links(expires);
create function invalidate_email_links() returns trigger language plpgsql as $$
begin
  if new.email is distinct from old.email then
    new.email_verified := false;
  end if;
  if new.email is distinct from old.email or new.password is distinct from old.password
     or new.role is distinct from old.role or new.disabled is distinct from old.disabled then
    delete from email_links where owner=old.id;
  end if;
  return new;
end;
$$;
create trigger email_security before update of email,password,role,disabled on users
  for each row execute function invalidate_email_links();
