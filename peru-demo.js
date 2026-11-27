/* Preview-only example itinerary: fictional customer schedule, no bookings or private data.
   Image credits and operating caveats: docs/PERU-PREVIEW-DEMO.md. */
(function (root) {
  'use strict';
  const image = name => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(name) + '?width=1100';
  const directions = name => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name + ', Peru');
  const photo = {
    cusco: image('Plaza de Armas Cusco, Peru.jpg'),
    plaza: image('Plaza de Armas - Cusco.jpg'),
    sanblas: image('San Blás - Cusco.jpg'),
    sacsay: image('Sacsayhuaman, Cusco.jpg'),
    ollanta: image('Ollantaytambo terraces.jpg'),
    moray: image('Moray.jpg'),
    chinchero: image('Chinchero.jpg'),
    aguas: image('Aguas Calientes, Peru (Unsplash).jpg'),
    machu: image('Machupicchu vista panorámica.jpg'),
    machuNear: image('Machu Picchu Up-close Panorama.jpg')
  };
  const makeDay = (day, date, entries) => entries.map(([time,title,description,duration,address,imageUrl,entry = '']) => ({
    activity_id: 'peru-'+date+'-'+time.replace(':',''),
    day_id: 'peru-'+date,
    day, day_date: date,
    time, title, description, duration_minutes: duration,
    address: address || '',
    image_url: imageUrl || '',
    map_url: address ? directions(address) : '',
    entry_time: entry,
    reservation_status: 'none',
    ticket_purchased: false,
    document_url: ''
  }));
  const itinerary = [
    ...makeDay('יום 1 · קוסקו והתאקלמות', '2027-05-18', [
      ['09:30','התאקלמות רגועה בקוסקו','קבלת פנים במלון, שתייה ומנוחה אחרי ההגעה לעיר הגבוהה. מומלץ להימנע ממאמץ בשעות הראשונות.',90,'Cusco',photo.cusco],
      ['11:30','פלאסה דה ארמאס','הליכה קלה בכיכר המרכזית: מרפסות קולוניאליות, הכנסיות ההיסטוריות והאווירה של קוסקו.',60,'Plaza de Armas del Cusco',photo.plaza],
      ['13:00','ארוחת צהריים והפסקה','זמן חופשי לארוחה לפי העדפות התזונה והכשרות של המטיילים. מסעדה אינה מוזמנת מראש.',75,'Centro Histórico Cusco',photo.cusco],
      ['15:00','סמטאות רובע סן בלאס','טיול נינוח ברובע האמנים, בסמטאות האבן ובחנויות הסדנאות. קצב קל בהתאם להסתגלות לגובה.',75,'San Blas Cusco',photo.sanblas],
      ['17:00','תצפית קצרה על העיר','סיום יום רגוע עם נקודת תצפית קרובה, או חזרה למלון למנוחה. העלייה מותנית בהרגשה.',45,'Mirador de San Cristobal Cusco',photo.cusco],
      ['19:00','ערב חופשי ולינה בקוסקו','ארוחה קלה, התארגנות ובדיקת ציוד ליציאה לעמק הקדוש בבוקר. הלינה טרם הוזמנה.',90,'Cusco',photo.cusco]
    ]),
    ...makeDay('יום 2 · העמק הקדוש', '2027-05-19', [
      ['08:00','יציאה מקוסקו לעמק הקדוש','ארוחת בוקר מוקדמת ויציאה ברכב פרטי או בהסעה מתואמת. מסלול התחבורה וזמני הנסיעה דורשים אישור.',90,'Cusco to Chinchero',photo.cusco],
      ['09:30','הכפר צ׳ינצ׳רו','ביקור במרכז היישוב האנדי ובנופי העמק. אפשר להוסיף מפגש עם אומנות אריגה מקומית.',70,'Chinchero Peru',photo.chinchero],
      ['11:15','טרסות מוראי','סיור בטרסות החקלאיות המעגליות, עם הסבר על השיטות החקלאיות של האינקה. כניסה בהתאם לפעילות האתר.',75,'Moray Archaeological Site Peru',photo.moray],
      ['13:00','הפסקת צהריים באורובמבה','זמן לארוחה ולמנוחה באמצע העמק הקדוש. התאמה לצרכי כשרות ומזון תידרש לפני הזמנה.',75,'Urubamba Peru',photo.ollanta],
      ['15:00','אתר אוליינטאיטמבו','סיור במדרגות ובטרסות האבן של המצודה ההיסטורית; אפשר לקצר את הטיפוס לפי היכולת.',105,'Ollantaytambo Archaeological Site',photo.ollanta],
      ['18:00','רכבת לעיירת מאצ׳ו פיצ׳ו','הגעה לתחנת אוליינטאיטמבו, נסיעה ברכבת לאגואס קליינטס ולינה בעיירה. שעת הרכבת והכרטיסים דורשים אישור.',120,'Ollantaytambo Train Station Peru',photo.ollanta],
      ['20:30','התארגנות ולינה באגואס קליינטס','ארוחת ערב ומנוחה לקראת ביקור מוקדם באתר. המלון וההסעות טרם הוזמנו.',60,'Aguas Calientes Peru',photo.aguas]
    ]),
    ...makeDay('יום 3 · מאצ׳ו פיצ׳ו', '2027-05-20', [
      ['06:30','ארוחת בוקר ויציאה לאוטובוס','התארגנות רגועה ועלייה לאוטובוס מהעיירה לשער הכניסה למאצ׳ו פיצ׳ו. מומלץ להגיע לפני חלון הכניסה שנקבע.',75,'Aguas Calientes Machu Picchu bus',photo.machuNear],
      ['08:00','ביקור מודרך במאצ׳ו פיצ׳ו','סיור בין הטרסות והמבנים ההיסטוריים במסלול המאושר בכרטיס. חשוב: שעה ומסלול מותנים בכרטיס כניסה שנרכש בפועל; כאן מדובר בהצעה בלבד.',165,'Machu Picchu Archaeological Site Peru',photo.machu],
      ['11:15','ירידה לעיירה ומנוחה','חזרה באוטובוס לאגואס קליינטס, שתייה ומנוחה לאחר הביקור.',75,'Aguas Calientes Peru',photo.aguas],
      ['12:45','ארוחת צהריים וזמן חופשי','זמן להתרעננות, לסיור קצר במרכז העיירה ולארוחה בהתאם להעדפות המטיילים.',90,'Machu Picchu Pueblo Peru',photo.aguas],
      ['15:00','רכבת חזרה לאוליינטאיטמבו','יציאה ברכבת מעיירת מאצ׳ו פיצ׳ו בחזרה לעמק הקדוש. יש להתאים את שעת הרכבת לשעת הכניסה לאתר בפועל.',120,'Machu Picchu Pueblo Railway Station',photo.ollanta],
      ['17:30','נסיעה לקוסקו וסיום המסלול','איסוף בתחנה והמשך לקוסקו. שעת ההגעה תלויה בהסעה, בתנאי הדרך ובלוח הרכבות.',120,'Ollantaytambo to Cusco Peru',photo.cusco]
    ])
  ];
  root.PerfectToursPeruDemo = Object.freeze({
    trip: {
      id:'demo-peru-three-days',public_id:'demo-peru-three-days',client_name:'',partner_name:'',
      destination:'פרו · קוסקו, העמק הקדוש ומאצ׳ו פיצ׳ו',
      language:'he',status:'active',
      start_date:'2027-05-18',end_date:'2027-05-20',destination_timezone:'America/Lima',
      hotel_name:'לינה בקוסקו ובאגואס קליינטס — בתיאום',
      booking_number:'',outbound_flight:'',return_flight:'',
      cover_image_url:photo.machu,
      welcome_message:'שלושה ימים בין העיר האינקאית, הנופים של העמק הקדוש ומאצ׳ו פיצ׳ו. המסלול מותאם לטיול שמתחיל בקוסקו; יש להקדים הגעה לעיר לצורך הסתגלות לגובה.',
      itinerary,documents:[]
    },
    settings:{business_name:'Perfect Tours',website:'https://perfecttours.co.il'},
    label:'מסלול להמחשה · ללא הזמנות שבוצעו'
  });
})(window);
