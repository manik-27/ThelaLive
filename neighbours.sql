-- Fictional stalls for the isolated walkthrough only.
update vendors set area='Pattanagere';
update routes set lat=12.9229797,lng=77.5053207,end_lat=12.9221444,end_lng=77.5047299;
insert into users(id,name,email,password,role)
select ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,n,'stall'||i||'@example.invalid','','vendor'
from (values(1,'Fatima Fruits'),(2,'Selvi Vegetables'),(3,'Murugan Tender Coconut'),(4,'Mohammed Kirana')) as x(i,n);
insert into vendors(id,status,category,kind,area,online,lat,lng,ping)
select ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'approved',category,kind,area,true,lat,lng,1798208100000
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

-- Additional simulated carts. Position updates use the offline street tracks.
insert into users(id,name,email,password,role)
select ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,n,'cart'||i||'@example.invalid','','vendor'
from (values(5,'Malli Greens'),(6,'Namma Roots'),(7,'Akka Fruit Cart'),(8,'Sunrise Farm'),(9,'Lime Tree'),(10,'Omkara Fresh')) as x(i,n);
insert into vendors(id,status,category,kind,area,online,ping)
select ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'approved',category,'cart',area,true,1798208100000
from (values(5,'Greens','Pattanagere Main Road'),(6,'Vegetables','Global Village Road'),(7,'Fruit','Pattanagere Main Road'),(8,'Vegetables','Pattanagere'),(9,'Fruit','Omkara Road'),(10,'Mixed','Pattanagere')) as x(i,category,area);
insert into products(vendor,name,unit,price,stock,initial,fresh_until,listed,discount,deal_day)
select ('50000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,n,unit,price,stock,stock,'2026-12-26',1798120800000,d,'2026-12-25'
from (values
(5,'Coriander','bunch',16,16,30),(5,'Mint','bunch',14,12,0),(5,'Curry leaves','bunch',10,22,0),(5,'Fenugreek','bunch',20,8,35),(5,'Spinach','bunch',18,14,0),(5,'Green beans','kg',70,6,0),
(6,'Potatoes','kg',32,30,0),(6,'Red onions','kg',42,26,30),(6,'Brinjal','kg',48,8,0),(6,'Okra','kg',60,12,40),(6,'Cauliflower','piece',34,10,0),(6,'Carrots','kg',50,14,0),
(7,'Apples','kg',165,15,0),(7,'Green grapes','kg',100,8,35),(7,'Oranges','kg',75,12,0),(7,'Mangoes','kg',136,6,30),(7,'Guava','kg',72,10,0),(7,'Papaya','kg',44,5,0),
(8,'Brinjal','kg',50,12,30),(8,'Cucumbers','kg',36,20,0),(8,'Cauliflower','piece',30,14,0),(8,'Green capsicum','kg',62,10,40),(8,'Okra','kg',64,9,0),(8,'Green beans','kg',69,5,0),
(9,'Lemons','4 pcs',22,14,0),(9,'Watermelon','kg',33,20,35),(9,'Coconut','piece',40,14,0),(9,'Oranges','kg',84,11,0),(9,'Green grapes','kg',105,7,30),(9,'Apples','kg',170,12,0),
(10,'Cucumbers','kg',32,9,30),(10,'Red onions','kg',36,14,0),(10,'Curry leaves','bunch',12,18,0),(10,'Papaya','kg',45,6,40),(10,'Mint','bunch',15,10,0),(10,'Potatoes','kg',38,21,0)
) as x(i,n,unit,price,stock,d);
