-- Fictional stalls for the isolated walkthrough only.
update vendors set area='Pattanagere';
update routes set lat=12.9229797,lng=77.5053207,end_lat=12.9221444,end_lng=77.5047299;
insert into users(id,name,email,password,role)
select ('50000000-0000-4000-8000-00000000000'||i)::uuid,n,'stall'||i||'@example.invalid','','vendor'
from (values(1,'Fatima Fruits'),(2,'Selvi Vegetables'),(3,'Murugan Tender Coconut'),(4,'Mohammed Kirana')) as x(i,n);
insert into vendors(id,status,category,kind,area,online,lat,lng,ping)
select ('50000000-0000-4000-8000-00000000000'||i)::uuid,'approved',category,kind,area,true,lat,lng,1798208100000
from (values
(1,'Fruit','cart','Pattanagere Main Road',12.9242729,77.5034487),
(2,'Vegetables','cart','Pattanagere',12.9245211,77.5063096),
(3,'Coconuts','shop','Pattanagere',12.9213762,77.5065321),
(4,'Groceries','shop','Pattanagere',12.9240013,77.5050972)) as x(i,category,kind,area,lat,lng);
insert into products(vendor,name,unit,price,stock,initial,fresh_until,listed,discount,deal_day)
select u.id,p.name,p.unit,p.price,p.stock,p.stock,'2026-12-26',1798120800000,0,'' from users u join
(values ('Rose Street Greens','Spinach','bunch',22,9),('Rose Street Greens','Carrots','kg',47,10),('Rose Street Greens','Mint','bunch',13,0),
('Metro Road Kirana','Red onions','kg',39,8),('Metro Road Kirana','Potatoes','kg',35,11),
('Fatima Fruits','Bananas','kg',55,12),('Fatima Fruits','Apples','kg',175,8),('Fatima Fruits','Mangoes','kg',142,6),('Fatima Fruits','Guava','kg',78,14),
('Selvi Vegetables','Carrots','kg',38,12),('Selvi Vegetables','Potatoes','kg',34,13),('Selvi Vegetables','Green beans','kg',74,9),('Selvi Vegetables','Spinach','bunch',19,11),
('Murugan Tender Coconut','Coconut','piece',35,15),('Murugan Tender Coconut','Watermelon','kg',32,12),('Murugan Tender Coconut','Papaya','kg',42,6),
('Mohammed Kirana','Lemons','4 pcs',21,10),('Mohammed Kirana','Red onions','kg',45,20),('Mohammed Kirana','Coconut','piece',38,9)) p(stall,name,unit,price,stock) on p.stall=u.name;
