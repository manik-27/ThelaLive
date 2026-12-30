alter table items add column qty integer not null default 1 check(qty between 1 and 100);
alter table items add column unit text not null default 'kg';
alter table vendors add column participates boolean not null default false;
alter table notes add column seen boolean not null default false;
create table favourites(owner uuid references users on delete cascade,product integer references products on delete cascade,primary key(owner,product));
create table plans(id serial primary key,owner uuid unique references users on delete cascade,area text not null,lat float8 not null,lng float8 not null,radius int not null,starts bigint not null,ends bigint not null);
create table plan_events(plan int references plans on delete cascade,vendor uuid references vendors on delete cascade,kind text,primary key(plan,vendor,kind));
create table saved_walks(id serial primary key, owner uuid not null references users on delete cascade, label text not null, points jsonb not null, unique(owner,label));
alter table notes add column source_plan integer references plans(id) on delete cascade, add column stall text;
