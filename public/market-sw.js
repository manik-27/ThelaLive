self.addEventListener('push',event=>{event.waitUntil(self.registration.showNotification('ThelaLive',{body:'You have a new market update.',tag:'market-update'}))});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow('/'))});
