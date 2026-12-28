alter table products add column lot_time text;
alter table needs add column weekdays text not null default '';
alter table needs add column enabled boolean not null default true;
alter table needs add column period text not null default 'Any time';
alter table crossings add column seen_day text;
create table corrections(
 id serial primary key, pickup int not null references holds, replacement int not null references products,
 qty integer not null check(qty between 1 and 100), price integer not null check(price between 1 and 100000),
 state text not null default 'pending', stamp bigint not null);
create unique index pending_change on corrections(pickup) where state='pending';
