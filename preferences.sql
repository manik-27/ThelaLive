create table addresses(id serial primary key,owner uuid not null references users,label text not null,address text not null);
create index addresses_owner on addresses(owner);
create table push_keys(id int primary key, public_key text not null,private_key text not null);
create table subscriptions(endpoint text primary key,session text not null references sessions(token) on delete cascade,keys jsonb not null,cursor int not null);
