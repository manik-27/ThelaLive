insert into users(id,name,email,password,role) values
('11111111-1111-4111-8111-111111111111','Asha','asha@example.invalid','','customer'),
('22222222-2222-4222-8222-222222222222','Rose Street Greens','greens@example.invalid','','vendor'),
('33333333-3333-4333-8333-333333333333','Market desk','desk@example.invalid','','admin'),
('44444444-4444-4444-8444-444444444444','Metro Road Kirana','shop@example.invalid','','vendor');
insert into vendors(id,status,category,kind,area,online,lat,lng,ping) values
('22222222-2222-4222-8222-222222222222','approved','Vegetables','cart','Pattanagere',true,12.922,77.499,1798208100000),
('44444444-4444-4444-8444-444444444444','approved','Groceries','shop','Metro Road',true,12.923,77.4991,1798208100000);
insert into products(vendor,name,unit,price,stock,initial,fresh_until,listed,discount,deal_day) values
('22222222-2222-4222-8222-222222222222','Tomatoes','kg',40,14,20,'2026-12-26',1798120800000,35,'2026-12-25'),
('22222222-2222-4222-8222-222222222222','Coriander','bunch',12,18,24,'2026-12-26',1798120800000,0,''),
('44444444-4444-4444-8444-444444444444','Tomatoes','kg',42,10,12,'2026-12-27',1798120800000,0,'');
insert into items(owner,name) select id,'Tomatoes' from users where role='customer';
insert into routes select id,12.9218,77.499,12.928,77.499 from users where role='customer';
insert into cases(buyer,vendor,kind,detail) values('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','complaint','Sample report about an unclear unit price.');
