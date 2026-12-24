// Azure UI localization. User-provided titles/descriptions are never translated.
// Values: Arabic source, English, French, Italian, Spanish.
const rows = [
["متوقعة", "Expected", "Prévue", "Previsto", "Previsto"],
["اختيارك", "Your choice", "Votre choix", "Tua scelta", "Tu elección"],
["شغّل", "Play", "Lire", "Riproduci", "Reproducir"],
["الجودات والقنوات", "Qualities and channels", "Qualités et chaînes", "Qualità e canali", "Calidades y canales"],
["اختار الرقم", "Choose the number", "Choisir le numéro", "Scegli il numero", "Elige el número"],
["مش في قنواتك؟ اختار بنفسك", "Not in your channels? Choose it", "Pas dans vos chaînes ? Choisissez", "Non è tra i tuoi canali? Scegli tu", "¿No está en tus canales? Elígelo"],
["القناة دي اختيارك إنت.", "You chose this channel.", "Vous avez choisi cette chaîne.", "Hai scelto tu questo canale.", "Tú elegiste este canal."],
["القناة المعلنة", "Announced channel", "Chaîne annoncée", "Canale annunciato", "Canal anunciado"],
["القناة لسه ماتعلنتش. دي القنوات اللي بتنقل البطولة دي عادةً.", "The channel is not announced yet. These usually show this competition.", "La chaîne n’est pas encore annoncée. Celles-ci diffusent d’habitude cette compétition.", "Il canale non è ancora annunciato. Questi di solito trasmettono la competizione.", "El canal aún no se ha anunciado. Estos suelen emitir esta competición."],
["القناة دي مش ظاهرة في اشتراكك. لو عندك باسم تاني، اختارها من هنا.", "This channel does not appear in your subscription. If you have it under another name, choose it here.", "Cette chaîne n’apparaît pas dans votre abonnement. Si vous l’avez sous un autre nom, choisissez-la ici.", "Questo canale non compare nel tuo abbonamento. Se lo hai con un altro nome, sceglilo qui.", "Este canal no aparece en tu suscripción. Si lo tienes con otro nombre, elígelo aquí."],
["مش دي القناة؟ اختار بنفسك", "Not the right channel? Choose it yourself", "Pas la bonne chaîne ? Choisissez", "Non è il canale giusto? Scegli tu", "¿No es el canal? Elígelo tú"],
["هيفتكر اختيارك لكل مباراة على القناة دي.", "Your choice is remembered for every match on this channel.", "Votre choix vaut pour tous les matchs de cette chaîne.", "La scelta vale per ogni partita su questo canale.", "Se recordará para cada partido en este canal."],
["هيفتكر اختيارك للمباراة دي.", "Your choice is remembered for this match.", "Votre choix vaut pour ce match.", "La scelta vale per questa partita.", "Se recordará para este partido."],
["دوّر في قنواتك", "Search your channels", "Chercher dans vos chaînes", "Cerca nei tuoi canali", "Busca en tus canales"],
["مفيش قناة بالاسم ده", "No channel by this name", "Aucune chaîne à ce nom", "Nessun canale con questo nome", "Ningún canal con ese nombre"],
["رجّع الاختيار التلقائي", "Back to the automatic choice", "Revenir au choix automatique", "Torna alla scelta automatica", "Volver a la elección automática"],
["جاري التحميل…", "Loading…", "Chargement…", "Caricamento…", "Cargando…"],
["الرياضة", "Sports", "Sport", "Sport", "Deportes"],
["اهتماماتي الرياضية", "My sports", "Mes sports", "I miei sport", "Mis deportes"],
["اختار اللي بتحب تتابعه. القائمة فيها البطولات الشغالة أو اللي هتبدأ خلال شهر، وبتتجدد لوحدها.", "Choose what you like to follow. The list holds the competitions that are on or begin within a month, and renews itself.", "Choisissez ce que vous suivez. La liste contient les compétitions en cours ou qui commencent dans le mois, et se met à jour toute seule.", "Scegli cosa seguire. L’elenco contiene le competizioni in corso o che iniziano entro un mese e si aggiorna da solo.", "Elige lo que quieres seguir. La lista incluye las competiciones en curso o que empiezan en un mes y se actualiza sola."],
["ورّيني المباريات", "Show me the matches", "Voir les matchs", "Mostra le partite", "Ver los partidos"],
["بيجمع مباريات الشهر", "Collecting the month’s matches", "Collecte des matchs du mois", "Raccolta delle partite del mese", "Reuniendo los partidos del mes"],
["أول مرة بتاخد دقيقة أو اتنين، وبعدها القائمة بتتجدد لوحدها.", "The first time takes a minute or two; after that the list renews itself.", "La première fois prend une minute ou deux ; ensuite la liste se met à jour seule.", "La prima volta richiede un minuto o due; poi l’elenco si aggiorna da solo.", "La primera vez tarda uno o dos minutos; después la lista se actualiza sola."],
["مفيش مباريات للي بتتابعه", "No matches for what you follow", "Aucun match pour ce que vous suivez", "Nessuna partita per ciò che segui", "No hay partidos de lo que sigues"],
["مواقع المباريات مش بترد دلوقتي. هيجرّب تاني لوحده.", "The match sites are not answering now. It will try again by itself.", "Les sites de matchs ne répondent pas. Nouvel essai automatique.", "I siti delle partite non rispondono ora. Riproverà da solo.", "Los sitios de partidos no responden ahora. Lo intentará de nuevo solo."],
["ضيف بطولات تانية من اهتماماتك.", "Add more competitions to your list.", "Ajoutez d’autres compétitions à votre liste.", "Aggiungi altre competizioni al tuo elenco.", "Añade más competiciones a tu lista."],
["شغالة دلوقتي", "On now", "En cours", "In corso", "En juego"],
["مفيش مباريات النهارده", "No matches today", "Aucun match aujourd’hui", "Nessuna partita oggi", "No hay partidos hoy"],
["مفيش مباريات الأسبوع ده", "No matches this week", "Aucun match cette semaine", "Nessuna partita questa settimana", "No hay partidos esta semana"],
["مفيش مباريات في اليوم ده", "No matches on this day", "Aucun match ce jour-là", "Nessuna partita in questo giorno", "No hay partidos este día"],
["أقرب مباراة", "Next match", "Prochain match", "Prossima partita", "Próximo partido"],
["القناة لسه ماتعلنتش", "Channel not announced yet", "Chaîne pas encore annoncée", "Canale non ancora annunciato", "Canal aún sin anunciar"],
["القناة مش معلنة", "Channel not announced", "Chaîne non annoncée", "Canale non annunciato", "Canal sin anunciar"],
["القناة معلنة", "Announced channel", "Chaîne annoncée", "Canale annunciato", "Canal anunciado"],
["الموعد لسه ماتأكدش", "Time not confirmed yet", "Horaire à confirmer", "Orario da confermare", "Hora por confirmar"],
["اتأجلت أو اتلغت", "Postponed or called off", "Reporté ou annulé", "Rinviata o annullata", "Aplazado o cancelado"],
["انتهت", "Ended", "Terminé", "Finita", "Finalizado"],
["استراحة", "Half-time", "Mi-temps", "Intervallo", "Descanso"],
["النهارده", "Today", "Aujourd’hui", "Oggi", "Hoy"],
["بكرة", "Tomorrow", "Demain", "Domani", "Mañana"],
["امبارح", "Yesterday", "Hier", "Ieri", "Ayer"],
["اليوم", "Day", "Jour", "Giorno", "Día"],
["الأسبوع", "Week", "Semaine", "Settimana", "Semana"],
["الشهر", "Month", "Mois", "Mese", "Mes"],
["المدة", "Period", "Période", "Periodo", "Periodo"],
["كل البطولات", "All competitions", "Toutes les compétitions", "Tutte le competizioni", "Todas las competiciones"],
["مباراة", "matches", "matchs", "partite", "partidos"],
["بيحدّث المباريات…", "Updating the matches…", "Mise à jour des matchs…", "Aggiornamento delle partite…", "Actualizando los partidos…"],
["آخر تحديث", "Last update", "Dernière mise à jour", "Ultimo aggiornamento", "Última actualización"],
["تعذّر تحميل المباريات", "The matches could not be loaded", "Impossible de charger les matchs", "Impossibile caricare le partite", "No se pudieron cargar los partidos"],
["جرّب تاني", "Try again", "Réessayer", "Riprova", "Reintentar"],
["دوّر على بطولة أو بلد أو فريق", "Find a competition, country or team", "Chercher une compétition, un pays ou une équipe", "Cerca una competizione, un paese o una squadra", "Busca una competición, un país o un equipo"],
["بيجمع البطولات", "Collecting the competitions", "Collecte des compétitions", "Raccolta delle competizioni", "Reuniendo las competiciones"],
["بتتابع", "You follow", "Vous suivez", "Segui", "Sigues"],
["بطولة", "competitions", "compétitions", "competizioni", "competiciones"],
["فريق", "teams", "équipes", "squadre", "equipos"],
["الفرق", "Teams", "Équipes", "Squadre", "Equipos"],
["مفيش مباريات الشهر ده", "No matches this month", "Aucun match ce mois-ci", "Nessuna partita questo mese", "Sin partidos este mes"],
["مفيش نتيجة بالاسم ده", "Nothing by this name", "Aucun résultat pour ce nom", "Nessun risultato con questo nome", "Nada con ese nombre"],
["كرة القدم", "Football", "Football", "Calcio", "Fútbol"],
["كرة السلة", "Basketball", "Basket", "Basket", "Baloncesto"],
["كرة اليد", "Handball", "Handball", "Pallamano", "Balonmano"],
["الكرة الطايرة", "Volleyball", "Volley", "Pallavolo", "Voleibol"],
["تنس", "Tennis", "Tennis", "Tennis", "Tenis"],
["سباقات", "Racing", "Course", "Corse", "Carreras"],
["فنون قتالية", "Combat sports", "Sports de combat", "Sport da combattimento", "Deportes de combate"],
["عربية", "Arab", "Arabes", "Arabe", "Árabes"],
["أوروبية", "European", "Européennes", "Europee", "Europeas"],
["قارية", "Continental", "Continentales", "Continentali", "Continentales"],
["رياضات وبطولات تانية", "Everything else", "Tout le reste", "Tutto il resto", "Todo lo demás"],
["بطولات عربية", "Arab tournaments", "Tournois arabes", "Tornei arabi", "Torneos árabes"],
["بطولات أوروبية", "European tournaments", "Tournois européens", "Tornei europei", "Torneos europeos"],
["بطولات قارية", "Continental tournaments", "Tournois continentaux", "Tornei continentali", "Torneos continentales"],
["عالمية", "International", "International", "Internazionali", "Internacionales"],
["مصر", "Egypt", "Égypte", "Egitto", "Egipto"],
["السعودية", "Saudi Arabia", "Arabie saoudite", "Arabia Saudita", "Arabia Saudí"],
["الإمارات", "UAE", "Émirats", "Emirati", "Emiratos"],
["قطر", "Qatar", "Qatar", "Qatar", "Catar"],
["المغرب", "Morocco", "Maroc", "Marocco", "Marruecos"],
["تونس", "Tunisia", "Tunisie", "Tunisia", "Túnez"],
["الجزائر", "Algeria", "Algérie", "Algeria", "Argelia"],
["العراق", "Iraq", "Irak", "Iraq", "Irak"],
["الأردن", "Jordan", "Jordanie", "Giordania", "Jordania"],
["البحرين", "Bahrain", "Bahreïn", "Bahrein", "Baréin"],
["سوريا", "Syria", "Syrie", "Siria", "Siria"],
["الكويت", "Kuwait", "Koweït", "Kuwait", "Kuwait"],
["عُمان", "Oman", "Oman", "Oman", "Omán"],
["لبنان", "Lebanon", "Liban", "Libano", "Líbano"],
["ليبيا", "Libya", "Libye", "Libia", "Libia"],
["السودان", "Sudan", "Soudan", "Sudan", "Sudán"],
["إنجلترا", "England", "Angleterre", "Inghilterra", "Inglaterra"],
["إسبانيا", "Spain", "Espagne", "Spagna", "España"],
["إيطاليا", "Italy", "Italie", "Italia", "Italia"],
["ألمانيا", "Germany", "Allemagne", "Germania", "Alemania"],
["فرنسا", "France", "France", "Francia", "Francia"],
["البرتغال", "Portugal", "Portugal", "Portogallo", "Portugal"],
["هولندا", "Netherlands", "Pays-Bas", "Paesi Bassi", "Países Bajos"],
["تركيا", "Turkey", "Turquie", "Turchia", "Turquía"],
["بلجيكا", "Belgium", "Belgique", "Belgio", "Bélgica"],
["اسكتلندا", "Scotland", "Écosse", "Scozia", "Escocia"],
["اليونان", "Greece", "Grèce", "Grecia", "Grecia"],
["سويسرا", "Switzerland", "Suisse", "Svizzera", "Suiza"],
["أفريقيا", "Africa", "Afrique", "Africa", "África"],
["آسيا", "Asia", "Asie", "Asia", "Asia"],
["الأمريكتين", "The Americas", "Amériques", "Americhe", "Américas"],
["أمريكا", "United States", "États-Unis", "Stati Uniti", "Estados Unidos"],
["البرازيل", "Brazil", "Brésil", "Brasile", "Brasil"],
["الأرجنتين", "Argentina", "Argentine", "Argentina", "Argentina"],
["جنوب أفريقيا", "South Africa", "Afrique du Sud", "Sudafrica", "Sudáfrica"],
["مساعد Azure", "Azure assistant", "Assistant Azure", "Assistente Azure", "Asistente Azure"],
["المحادثة المباشرة بتستخدم مفتاح OpenAI اللي فوق، وبتتحسب على رصيده.", "Live conversation uses the OpenAI key above and is billed to its credit.", "La conversation en direct utilise la clé OpenAI ci-dessus et est facturée sur son crédit.", "La conversazione dal vivo usa la chiave OpenAI qui sopra e ne consuma il credito.", "La conversación en directo usa la clave de OpenAI de arriba y consume su saldo."],
["المفتاح", "Key", "Clé", "Chiave", "Clave"],
["عناوين اتعرّف عليها", "Titles it identified", "Titres identifiés", "Titoli identificati", "Títulos identificados"],
["عناوين ليها رقم IMDb", "Titles with an IMDb number", "Titres avec un numéro IMDb", "Titoli con numero IMDb", "Títulos con número de IMDb"],
["الاستهلاك", "Usage", "Utilisation", "Utilizzo", "Uso"],
["استهلاك اليوم من التطبيق", "Used by the app today", "Utilisé par l’app aujourd’hui", "Usato oggi dall’app", "Usado hoy por la app"],
["اختبار المفتاح", "Test the key", "Tester la clé", "Prova la chiave", "Probar la clave"],
["هات مفتاح", "Get a key", "Obtenir une clé", "Ottieni una chiave", "Obtener una clave"],
["القصة والممثلين والتقييم والبوستر", "Story, cast, rating and poster", "Histoire, acteurs, note et affiche", "Trama, cast, voto e locandina", "Historia, reparto, nota y póster"],
["تقييمات IMDb وRotten Tomatoes وMetacritic", "IMDb, Rotten Tomatoes and Metacritic ratings", "Notes IMDb, Rotten Tomatoes et Metacritic", "Voti IMDb, Rotten Tomatoes e Metacritic", "Notas de IMDb, Rotten Tomatoes y Metacritic"],
["الخدمة مش بتعلن رصيد متبقي", "The service does not announce a remaining balance", "Le service n’annonce pas de solde restant", "Il servizio non comunica un saldo residuo", "El servicio no informa del saldo restante"],
["{n} طلب. الخدمة مش بتعلن المتبقي.", "{n} requests. The service does not announce what is left.", "{n} requêtes. Le service n’annonce pas le reste.", "{n} richieste. Il servizio non comunica il residuo.", "{n} solicitudes. El servicio no informa de las restantes."],
["بيختبر المفتاح…", "Testing the key…", "Test de la clé…", "Verifica della chiave…", "Probando la clave…"],
["المفتاح شغال.", "The key works.", "La clé fonctionne.", "La chiave funziona.", "La clave funciona."],
["المفتاح غلط أو اتلغى.", "The key is wrong or was revoked.", "La clé est erronée ou révoquée.", "La chiave è errata o revocata.", "La clave es incorrecta o fue revocada."],
["المفتاح سليم بس حصته خلصت دلوقتي.", "The key is valid but its quota is used up for now.", "Clé valide, mais quota épuisé pour l’instant.", "Chiave valida, ma quota esaurita per ora.", "Clave válida, pero cuota agotada por ahora."],
["مفيش اتصال بالخدمة. جرّب تاني.", "Cannot reach the service. Try again.", "Service injoignable. Réessayez.", "Servizio non raggiungibile. Riprova.", "No se puede conectar. Inténtalo de nuevo."],
["الخدمة ردّت بخطأ. جرّب بعدين.", "The service answered with an error. Try later.", "Le service a répondu par une erreur. Réessayez plus tard.", "Il servizio ha risposto con un errore. Riprova più tardi.", "El servicio respondió con un error. Inténtalo más tarde."],
["مفيش مفتاح محفوظ.", "No key is saved.", "Aucune clé enregistrée.", "Nessuna chiave salvata.", "No hay ninguna clave guardada."],
["قناة", "Channel", "Chaîne", "Canale", "Canal"],
["رتّب الشريط", "Arrange the bar", "Organiser la barre", "Ordina la barra", "Ordenar la barra"],
["اسحب القسم لمكانه، أو استخدم الأسهم. والمفتاح بيخفيه أو يظهره.", "Drag a section to its place, or use the arrows. The switch shows or hides it.", "Glissez une section ou utilisez les flèches. L’interrupteur l’affiche ou la masque.", "Trascina una sezione o usa le frecce. L’interruttore la mostra o la nasconde.", "Arrastra una sección o usa las flechas. El interruptor la muestra u oculta."],
["تم", "Done", "Terminé", "Fatto", "Listo"],
["الترتيب الأصلي", "Original order", "Ordre d’origine", "Ordine originale", "Orden original"],
["لأعلى", "Up", "Monter", "Su", "Subir"],
["لأسفل", "Down", "Descendre", "Giù", "Bajar"],
["إظهار", "Show", "Afficher", "Mostra", "Mostrar"],
["ثابت", "Fixed", "Fixe", "Fisso", "Fijo"],
["معاينة صامتة من مشهد داخل العمل", "Silent preview from inside the title", "Aperçu muet d’une scène du titre", "Anteprima muta da una scena", "Vista previa muda de una escena"],
["بتستخدم اتصال من اشتراكك، وبتقف لوحدها أثناء المشاهدة أو التنزيل", "Uses one connection of your subscription and stops by itself while watching or downloading", "Utilise une connexion de votre abonnement et s’arrête pendant la lecture ou le téléchargement", "Usa una connessione dell’abbonamento e si ferma durante la visione o il download", "Usa una conexión de tu suscripción y se detiene al ver o descargar"],
["البيانات دي غلط", "This data is wrong", "Ces informations sont fausses", "Questi dati sono errati", "Estos datos son incorrectos"],
["اختار العمل الصحيح", "Choose the right title", "Choisir le bon titre", "Scegli il titolo giusto", "Elige el título correcto"],
["الاسم في الاشتراك", "Name in the subscription", "Nom dans l’abonnement", "Nome nell’abbonamento", "Nombre en la suscripción"],
["عندك تصحيح مكتوب بإيدك للعمل ده. اختيارك هنا هيحل محله.", "You typed a correction for this title. Your choice here replaces it.", "Vous avez saisi une correction. Votre choix la remplacera.", "Hai scritto una correzione. La scelta qui la sostituirà.", "Escribiste una corrección. Tu elección la sustituirá."],
["ابحث باسم تاني", "Search another name", "Chercher un autre nom", "Cerca un altro nome", "Buscar otro nombre"],
["بحث", "Search", "Rechercher", "Cerca", "Buscar"],
["ثبّت الاختيار", "Pin this choice", "Fixer ce choix", "Fissa la scelta", "Fijar la elección"],
["مش موجود، اخفي البيانات", "Not listed, hide the data", "Absent, masquer les infos", "Non c’è, nascondi i dati", "No está, ocultar los datos"],
["خلي التطبيق يحدد", "Let the app decide", "Laisser l’application décider", "Lascia decidere all’app", "Que decida la aplicación"],
["اكتب البيانات بإيدي", "Type the details myself", "Saisir moi-même", "Scrivo io i dati", "Escribir los datos"],
["بيدوّر على الأعمال…", "Looking for titles…", "Recherche des titres…", "Ricerca dei titoli…", "Buscando títulos…"],
["مفيش نتايج. جرّب الاسم الأصلي أو اسم تاني.", "No results. Try the original name or another one.", "Aucun résultat. Essayez le nom original ou un autre.", "Nessun risultato. Prova il nome originale o un altro.", "Sin resultados. Prueba el nombre original u otro."],
["بيحفظ…", "Saving…", "Enregistrement…", "Salvataggio…", "Guardando…"],
["اتخفت البيانات", "Data hidden", "Infos masquées", "Dati nascosti", "Datos ocultos"],
["التطبيق حدد العمل من جديد", "The app decided again", "L’application a décidé à nouveau", "L’app ha deciso di nuovo", "La aplicación decidió de nuevo"],
["اتثبت اختيارك", "Your choice is pinned", "Votre choix est fixé", "Scelta fissata", "Elección fijada"],
["فهرسة المكتبة", "Library indexing", "Indexation de la bibliothèque", "Indicizzazione della libreria", "Indexación de la biblioteca"],
["بتجيب القصة والممثلين والتقييم لكل عنوان في اشتراكاتك.", "Finds the story, cast and rating of every title in your subscriptions.", "Trouve l’histoire, la distribution et la note de chaque titre de vos abonnements.", "Trova trama, cast e voto di ogni titolo dei tuoi abbonamenti.", "Busca la historia, el reparto y la nota de cada título de tus suscripciones."],
["بقصة", "With a story", "Avec résumé", "Con trama", "Con sinopsis"],
["بأسماء الممثلين", "With cast", "Avec distribution", "Con cast", "Con reparto"],
["ما اتعرفش عليه", "Not recognised", "Non reconnus", "Non riconosciuti", "No reconocidos"],
["جرّب الناقصين تاني", "Try the missing ones again", "Réessayer les manquants", "Riprova i mancanti", "Reintentar los que faltan"],
["واقف عشان الجهاز على البطارية.", "Paused while on battery.", "En pause sur batterie.", "In pausa a batteria.", "En pausa con batería."],
["بيجيب القصص وأسماء الممثلين", "Getting stories and cast names", "Récupération des résumés et distributions", "Recupero di trame e cast", "Obteniendo sinopsis y repartos"],
["فاضل", "Left:", "Restants :", "Rimasti:", "Quedan:"],
["دلوقتي:", "Now:", "En cours :", "Ora:", "Ahora:"],
["باقي حوالي", "About", "Encore environ", "Ancora circa", "Aproximadamente"],
["ساعة", "hours", "heures", "ore", "horas"],
["الفهرسة خلصت، وكل العناوين اتعرفت.", "Indexing is finished and every title was recognised.", "Indexation terminée, tous les titres sont reconnus.", "Indicizzazione finita, tutti i titoli riconosciuti.", "Indexación terminada, todos los títulos reconocidos."],
["الفهرسة خلصت، مش واقفة.", "Indexing is finished, not stuck.", "L’indexation est terminée, pas bloquée.", "L’indicizzazione è finita, non bloccata.", "La indexación terminó, no está detenida."],
["العناوين اللي ما اتعرفش عليها أساميها ناقصة، أو في كذا عمل بنفس الاسم، أو مش أفلام أصلاً. بيجرّبها تاني لوحده كل أسبوعين.", "The unrecognised titles have incomplete names, share a name with other works, or are not films at all. They are tried again every two weeks.", "Les titres non reconnus ont un nom incomplet, partagé, ou ne sont pas des films. Nouvel essai toutes les deux semaines.", "I titoli non riconosciuti hanno nomi incompleti, condivisi, o non sono film. Si riprova ogni due settimane.", "Los títulos no reconocidos tienen nombres incompletos, compartidos o no son películas. Se reintentan cada dos semanas."],
["مفتاح TMDb المجاني من الإعدادات بيعرّفه على عناوين أكتر.", "A free TMDb key in Settings recognises more titles.", "Une clé TMDb gratuite dans les réglages en reconnaît davantage.", "Una chiave TMDb gratuita nelle impostazioni ne riconosce di più.", "Una clave TMDb gratuita en Ajustes reconoce más títulos."],
["فهرسة القصص والممثلين", "Stories and cast indexing", "Indexation des résumés et distributions", "Indicizzazione di trame e cast", "Indexación de sinopsis y repartos"],
["تقدّم الفهرسة", "Indexing progress", "Progression de l’indexation", "Avanzamento dell’indicizzazione", "Progreso de la indexación"],
["لسه مفيش عناوين. أضف اشتراك الأول.", "No titles yet. Add a subscription first.", "Aucun titre. Ajoutez d’abord un abonnement.", "Ancora nessun titolo. Aggiungi prima un abbonamento.", "Aún no hay títulos. Añade primero una suscripción."],
["مستني الإنترنت، وهيكمّل لوحده.", "Waiting for the internet. It will go on by itself.", "En attente d’Internet. La reprise est automatique.", "In attesa di Internet. Riprenderà da sola.", "Esperando a Internet. Seguirá sola."],
["بيفحص العناوين…", "Checking titles…", "Vérification des titres…", "Controllo dei titoli…", "Comprobando títulos…"],
["بيراجع العناوين اللي ما اتعرّفش عليها…", "Checking the unrecognised titles again…", "Nouvelle vérification des titres non reconnus…", "Nuovo controllo dei titoli non riconosciuti…", "Revisando los títulos no reconocidos…"],
["بيكمّل بيانات العناوين العربية…", "Completing the Arabic titles…", "Complément des titres arabes…", "Completamento dei titoli arabi…", "Completando los títulos árabes…"],
["خلصت. العناوين الجديدة بتتفحص أول ما تنزل.", "Done. New titles are checked as they arrive.", "Terminé. Les nouveaux titres sont vérifiés dès leur arrivée.", "Fatto. I nuovi titoli vengono controllati appena arrivano.", "Listo. Los títulos nuevos se comprueban al llegar."],
["تم فحصه", "Checked", "Vérifiés", "Controllati", "Comprobados"],
["مؤكد", "Certain", "Certains", "Certi", "Seguros"],
["مرجّح", "Likely", "Probables", "Probabili", "Probables"],
["غير متاح", "Not available", "Indisponibles", "Non disponibili", "No disponibles"],
["كمّل بعد ما أقفل التطبيق", "Continue after I close the app", "Continuer après la fermeture de l’application", "Continua dopo la chiusura dell’app", "Continuar al cerrar la aplicación"],
["بيشتغل في الخلفية من غير شاشة، ويقف على البطارية، ويقفل لوحده لما يخلص.", "Runs in the background without a window, pauses on battery, and closes when done.", "Fonctionne en arrière-plan sans fenêtre, se met en pause sur batterie et se ferme une fois terminé.", "Funziona in background senza finestra, si ferma a batteria e si chiude al termine.", "Funciona en segundo plano sin ventana, se pausa con batería y se cierra al terminar."],
["عرض على التلفزيون", "Cast to TV", "Diffuser sur le téléviseur", "Trasmetti alla TV", "Transmitir al televisor"],
["إيقاف العرض", "Stop casting", "Arrêter la diffusion", "Interrompi trasmissione", "Detener transmisión"],
["يعرض الآن على", "Now casting to", "Diffusion sur", "In riproduzione su", "Transmitiendo a"],
["جاري البحث عن التلفزيونات على نفس شبكة Wi-Fi…", "Looking for TVs on this network…", "Recherche de téléviseurs sur ce réseau…", "Ricerca TV nella rete…", "Buscando televisores en esta red…"],
["لم يظهر تلفزيون. وصّل الجهازين بنفس الشبكة وفعّل Google Cast أو DLNA على التلفزيون.", "No TV found. Connect both devices to the same network and enable Google Cast or DLNA on your TV.", "Aucun téléviseur. Connectez les deux appareils au même réseau et activez Google Cast ou DLNA.", "Nessuna TV. Collega i dispositivi alla stessa rete e abilita Google Cast o DLNA.", "No hay televisores. Conecta ambos dispositivos a la misma red y activa Google Cast o DLNA."],
["التعرّف على الصوت", "Speech recognition", "Reconnaissance vocale", "Riconoscimento vocale", "Reconocimiento de voz"],
["الوضع المحلي يعمل على جهازك. عند اختيار Microsoft Speech تُرسل مقاطع البحث الصوتي إلى مورد Azure الخاص بك.", "Local mode runs on your device. Microsoft Speech sends voice search audio to your Azure resource.", "Le mode local utilise votre appareil. Microsoft Speech envoie le son à votre ressource Azure.", "La modalità locale usa il dispositivo. Microsoft Speech invia la voce alla tua risorsa Azure.", "El modo local usa tu dispositivo. Microsoft Speech envía el audio a tu recurso de Azure."],
["محرك الصوت", "Speech engine", "Moteur vocal", "Motore vocale", "Motor de voz"],
["محلي", "On device", "Sur cet appareil", "Sul dispositivo", "En el dispositivo"],
["العربية المصرية", "Egyptian Arabic", "Arabe égyptien", "Arabo egiziano", "Árabe egipcio"],
["اسم مورد Azure", "Azure resource name", "Nom de ressource Azure", "Nome risorsa Azure", "Nombre del recurso de Azure"],
["مفتاح الصوت", "Speech key", "Clé vocale", "Chiave vocale", "Clave de voz"],
["مسح مفتاح الصوت", "Remove speech key", "Supprimer la clé vocale", "Rimuovi chiave vocale", "Eliminar clave de voz"],
["رئيسية المكتبة", "Library home", "Accueil de la bibliothèque", "Home della libreria", "Inicio de biblioteca"],
["حساب الرفع", "Upload account", "Compte de destination", "Account di caricamento", "Cuenta de destino"],
["الحساب الذي اخترته للرفع", "Account selected for uploads", "Compte choisi pour les envois", "Account scelto per i caricamenti", "Cuenta elegida para subir archivos"],
["تغيير حساب الرفع", "Switch upload account", "Changer de compte", "Cambia account", "Cambiar cuenta"],
["اختيار حساب Google للرفع", "Choose upload account", "Choisir le compte Google", "Scegli account Google", "Elegir cuenta de Google"],
["اقتراح من الإنترنت", "Online suggestion", "Suggestion en ligne", "Suggerimento online", "Sugerencia en línea"],
["متاح في مكتبتك", "In your library", "Dans votre bibliothèque", "Nella tua libreria", "En tu biblioteca"],
["أدخل المفتاح الذي تريد إضافته أو تعديله", "Enter the key to add or update", "Saisissez la clé à modifier", "Inserisci la chiave da aggiornare", "Introduce la clave que deseas actualizar"],
["تم حذف المفتاح المحدد", "Selected key removed", "Clé sélectionnée supprimée", "Chiave rimossa", "Clave eliminada"],
['عرض الكل','View all','Tout voir','Vedi tutto','Ver todo'],
['لا توجد نتائج','No results','Aucun résultat','Nessun risultato','Sin resultados'],
['الجودة التلقائية','Automatic quality','Qualité automatique','Qualità automatica','Calidad automática'],
['مباشر','Live','En direct','In diretta','En directo'],
["خيارات المشاهدة", "Viewing options", "Options de lecture", "Opzioni di visione", "Opciones de reproducción"],
["الصوت والترجمة", "Audio & subtitles", "Audio et sous-titres", "Audio e sottotitoli", "Audio y subtítulos"],
["الصورة والجودة", "Picture & quality", "Image et qualité", "Immagine e qualità", "Imagen y calidad"],
["التشغيل والمصادر", "Playback & sources", "Lecture et sources", "Riproduzione e sorgenti", "Reproducción y fuentes"],
["التشغيل تلقائيًا عند نهاية الحلقة", "Plays when this episode ends", "Lecture à la fin de cet épisode", "Riproduzione a fine episodio", "Se reproduce al finalizar el episodio"],
["انتهت الحلقة", "Episode finished", "Épisode terminé", "Episodio terminato", "Episodio terminado"],
["إلغاء التشغيل التلقائي لهذه الحلقة", "Cancel auto-next for this episode", "Annuler la suite automatique pour cet épisode", "Annulla la riproduzione automatica per questo episodio", "Cancelar el siguiente automático en este episodio"],
["إخفاء التالي", "Dismiss up next", "Masquer la suite", "Nascondi il prossimo", "Ocultar el siguiente"],
["تشغيل التالي", "Play next", "Lire la suite", "Riproduci il prossimo", "Reproducir siguiente"],
["حفظ موضع المشاهدة", "Bookmark this moment", "Marquer ce moment", "Salva questo momento", "Guardar este punto"],
["لا توجد علامات محفوظة لهذا الفيديو.", "No bookmarks for this video.", "Aucun repère pour cette vidéo.", "Nessun segnalibro per questo video.", "Este vídeo no tiene marcadores."],
["هذا المصدر يتيح جودة واحدة", "This source offers one quality", "Cette source propose une seule qualité", "Questa sorgente offre una sola qualità", "Esta fuente ofrece una única calidad"],
["الجودة يحددها المصدر في mpv", "The source sets the quality in mpv", "La source fixe la qualité dans mpv", "La sorgente determina la qualità in mpv", "La fuente determina la calidad en mpv"],
["من مكتبتك", "From your library", "Dans votre bibliothèque", "Dalla tua libreria", "De tu biblioteca"],
["أضف اشتراكك الأول", "Add your first subscription", "Ajoutez votre premier abonnement", "Aggiungi il tuo primo abbonamento", "Añade tu primera suscripción"],
["اربط اشتراك Xtream أو قائمة M3U لتظهر أفلامك ومسلسلاتك وقنواتك هنا.", "Connect Xtream or an M3U playlist to see your movies, series and channels here.", "Connectez Xtream ou une liste M3U pour afficher vos films, séries et chaînes.", "Collega Xtream o una lista M3U per vedere qui film, serie e canali.", "Conecta Xtream o una lista M3U para ver aquí películas, series y canales."],
["إزالة من المفضلة", "Remove from favourites", "Retirer des favoris", "Rimuovi dai preferiti", "Quitar de favoritos"],
["الوقت المتبقي", "Remaining", "Temps restant", "Rimangono", "Quedan"],
["خيارات إضافية", "More options", "Plus d’options", "Altre opzioni", "Más opciones"],
["لا توجد حلقات مطابقة", "No matching episodes", "Aucun épisode correspondant", "Nessun episodio corrispondente", "Ningún episodio coincide"],
["ابحث باسم الحلقة أو رقمها", "Search by episode title or number", "Rechercher un épisode par titre ou numéro", "Cerca per titolo o numero di episodio", "Buscar episodio por título o número"],
["لا تتوفر حلقات من هذا المصدر", "No episodes available from this source", "Aucun épisode disponible pour cette source", "Nessun episodio disponibile da questa sorgente", "No hay episodios disponibles en esta fuente"],
["جارٍ تحميل الحلقات", "Loading episodes", "Chargement des épisodes", "Caricamento episodi", "Cargando episodios"],
["ابحث عن تصنيف", "Find a category", "Rechercher une catégorie", "Cerca una categoria", "Buscar categoría"],
["لا توجد تصنيفات مطابقة", "No matching categories", "Aucune catégorie correspondante", "Nessuna categoria corrispondente", "Ninguna categoría coincide"],
["التصنيفات", "Categories", "Catégories", "Categorie", "Categorías"],
["التصنيفات السابقة", "Previous categories", "Catégories précédentes", "Categorie precedenti", "Categorías anteriores"],
["التصنيفات التالية", "More categories", "Catégories suivantes", "Altre categorie", "Más categorías"],
["ترتيب", "Sort", "Trier", "Ordina", "Ordenar"],
["السابق", "Previous", "Précédent", "Precedente", "Anterior"],
["التالي", "Next", "Suivant", "Successivo", "Siguiente"],
["الحلقة", "Episode", "Épisode", "Episodio", "Episodio"],
["مقترحات لك", "Picks for you", "Suggestions", "Scelti per te", "Sugerencias"],
["أفلام من كل الاشتراكات", "Movies across subscriptions", "Films de tous les abonnements", "Film da tutti gli abbonamenti", "Películas de todas las suscripciones"],
["رجوع 10 ثوان", "Back 10 seconds", "Reculer de 10 secondes", "Indietro di 10 secondi", "Retroceder 10 segundos"],
["تقديم 10 ثوان", "Forward 10 seconds", "Avancer de 10 secondes", "Avanti di 10 secondi", "Avanzar 10 segundos"],
["التفاصيل", "Details", "Détails", "Dettagli", "Detalles"],
["كتم الصوت", "Mute", "Couper le son", "Disattiva audio", "Silenciar"],
["إلغاء كتم الصوت", "Unmute", "Activer le son", "Riattiva audio", "Activar sonido"],
["تغيير المظهر", "Change appearance", "Changer l’apparence", "Cambia aspetto", "Cambiar aspecto"],
["فيلم", "Movie", "Film", "Film", "Película"],
["مسلسل", "Series", "Série", "Serie", "Serie"],
["إعدادات المشغّل", "Player settings", "Réglages du lecteur", "Impostazioni del lettore", "Ajustes del reproductor"],
["العنصر التالي", "Next item", "Élément suivant", "Elemento successivo", "Siguiente elemento"],
["الجودة", "Quality", "Qualité", "Qualità", "Calidad"],
["التقييم", "Rating", "Note", "Valutazione", "Puntuación"],
["إخفاء القائمة", "Close panel", "Fermer le panneau", "Chiudi pannello", "Cerrar panel"],
["إضافة تصنيف", "Add category", "Ajouter une catégorie", "Aggiungi categoria", "Añadir categoría"],

['المزيد','More','Plus','Altro','Más'],
['رجوع للمكتبة','Back to library','Retour à la bibliothèque','Torna alla raccolta','Volver a la biblioteca'],
['تغيير المصدر','Change source','Changer de source','Cambia sorgente','Cambiar fuente'],
['جودة الصورة','Video quality','Qualité vidéo','Qualità video','Calidad de vídeo'],
['تمديد الصورة','Stretch','Étirer','Estendi','Estirar'],
['الرئيسية','Home','Accueil','Home','Inicio'],
['القنوات المباشرة','Live TV','TV en direct','TV in diretta','TV en vivo'],
['المكتبة الموحدة','Unified Library','Bibliothèque unifiée','Libreria unificata','Biblioteca unificada'],
['الأفلام','Movies','Films','Film','Películas'],
['المسلسلات','Series','Séries','Serie TV','Series'],
['المفضلة','Favorites','Favoris','Preferiti','Favoritos'],
['شوهد مؤخرًا','Recently watched','Vus récemment','Visti di recente','Visto recientemente'],
['مدير التنزيلات','Download manager','Gestionnaire de téléchargements','Gestore download','Gestor de descargas'],
['مركز التنزيلات','Download center','Centre des téléchargements','Centro download','Centro de descargas'],
['استوديو البلايليست','Playlist Studio','Studio playlists','Studio playlist','Estudio de listas'],
['مركز التحكم','Control center','Centre de contrôle','Centro di controllo','Centro de control'],
['إدارة الاشتراكات','Manage subscriptions','Gérer les abonnements','Gestisci abbonamenti','Gestionar suscripciones'],
['إضافة اشتراك','Add subscription','Ajouter un abonnement','Aggiungi abbonamento','Añadir suscripción'],
['اختر اشتراكًا','Choose a subscription','Choisissez un abonnement','Scegli un abbonamento','Elige una suscripción'],
['القائمة','Playlist','Liste de lecture','Playlist','Lista de reproducción'],
['إخفاء','Hide','Masquer','Nascondi','Ocultar'],
['قائمة التشغيل','Playlist','Liste de lecture','Playlist','Lista de reproducción'],
['الإعدادات','Settings','Paramètres','Impostazioni','Configuración'],
['مركز المشاهدة','Player workspace','Espace de lecture','Area di riproduzione','Centro de reproducción'],
['ملء الشاشة','Fullscreen','Plein écran','Schermo intero','Pantalla completa'],
['بحث في قائمة التشغيل…','Search playlist…','Rechercher dans la liste…','Cerca nella playlist…','Buscar en la lista…'],
['تشغيل التالي تلقائيًا','Autoplay next','Lire le suivant automatiquement','Riproduci successivo automaticamente','Reproducir siguiente automáticamente'],
['المحتوى','Content','Contenu','Contenuto','Contenido'],
['العلامات','Bookmarks','Favoris temporels','Segnalibri','Marcadores'],
['علامات','Bookmarks','Signets','Segnalibri','Marcadores'],
['بحث داخل هذا القسم','Search this section','Rechercher dans cette section','Cerca in questa sezione','Buscar en esta sección'],
['الكل','All','Tout','Tutti','Todos'],
['ترتيب حسب','Sort by','Trier par','Ordina per','Ordenar por'],
['تحديث','Refresh','Actualiser','Aggiorna','Actualizar'],
['ملء مع قص','Fill (crop)','Remplir (recadrer)','Riempi (ritaglia)','Rellenar (recortar)'],
['احتواء','Fit','Ajuster','Adatta','Ajustar'],
['تمديد','Stretch','Étirer','Allunga','Estirar'],
['إغلاق','Close','Fermer','Chiudi','Cerrar'],
['إعادة المحاولة','Retry','Réessayer','Riprova','Reintentar'],
['مشاهدة','Watch','Regarder','Guarda','Ver'],
['تشغيل الآن','Play now','Lire maintenant','Riproduci ora','Reproducir ahora'],
['الحلقة التالية','Next episode','Épisode suivant','Episodio successivo','Siguiente episodio'],
['القناة التالية','Next channel','Chaîne suivante','Canale successivo','Siguiente canal'],
['القناة السابقة','Previous channel','Chaîne précédente','Canale precedente','Canal anterior'],
['استكمال المشاهدة','Continue watching','Continuer à regarder','Continua a guardare','Continuar viendo'],
['أكمل المشاهدة','Continue watching','Continuer à regarder','Continua a guardare','Continuar viendo'],
['الإضافة للمفضلة','Add to favorites','Ajouter aux favoris','Aggiungi ai preferiti','Añadir a favoritos'],
['إضافة للمفضلة','Add to favorites','Ajouter aux favoris','Aggiungi ai preferiti','Añadir a favoritos'],
['تفاصيل الفيلم','Movie details','Détails du film','Dettagli film','Detalles de película'],
['المواسم والحلقات','Seasons and episodes','Saisons et épisodes','Stagioni ed episodi','Temporadas y episodios'],
['الموسم','Season','Saison','Stagione','Temporada'],
['تنزيل الموسم','Download season','Télécharger la saison','Scarica stagione','Descargar temporada'],
['تنزيل المسلسل','Download series','Télécharger la série','Scarica serie','Descargar serie'],
['تنزيل الحلقة','Download episode','Télécharger épisode','Scarica episodio','Descargar episodio'],
['المسار الصوتي','Audio track','Piste audio','Traccia audio','Pista de audio'],
['ترجمة البث','Stream subtitles','Sous-titres du flux','Sottotitoli stream','Subtítulos del stream'],
['الصوت','Audio','Audio','Audio','Audio'],
['الترجمة','Subtitles','Sous-titres','Sottotitoli','Subtítulos'],
['أبعاد الصورة','Video fit','Format vidéo','Formato video','Formato de vídeo'],
['السرعة','Speed','Vitesse','Velocità','Velocidad'],
['المستوى','Level','Niveau','Livello','Nivel'],
['جودة البث','Stream quality','Qualité du flux','Qualità stream','Calidad del stream'],
['ترجمة محلية','Local subtitles','Sous-titres locaux','Sottotitoli locali','Subtítulos locales'],
['معلومات البث','Stream info','Infos du flux','Info stream','Información del stream'],
['نسخ التشخيص','Copy diagnostics','Copier diagnostic','Copia diagnosi','Copiar diagnóstico'],
['مؤقت النوم','Sleep timer','Minuterie veille','Timer spegnimento','Temporizador'],
['إيقاف','Off','Désactivé','Disattivato','Desactivado'],
['تلقائي','Auto','Auto','Automatico','Automático'],
['افتراضي','Default','Par défaut','Predefinito','Predeterminado'],
['إعدادات الفيديو المتقدمة','Advanced video settings','Paramètres vidéo avancés','Impostazioni video avanzate','Ajustes avanzados de vídeo'],
['إيقاف مؤقت','Pause','Pause','Pausa','Pausa'],
['وضع السينما','Cinema mode','Mode cinéma','Modalità cinema','Modo cine'],
['تصفّح','Browse','Parcourir','Sfoglia','Explorar'],
['البيانات والخصوصية','Data & privacy','Données et confidentialité','Dati e privacy','Datos y privacidad'],
['المظهر العام','Appearance','Apparence','Aspetto','Apariencia'],
['لغة الواجهة','Language','Langue de l’interface','Lingua interfaccia','Idioma de interfaz'],
['ثيم الهوية','Brand theme','Thème de marque','Tema del marchio','Tema de marca'],
['المظهر وتجربة التصفح','Appearance and browsing','Apparence et navigation','Aspetto e navigazione','Apariencia y navegación'],
['الفيديو والتشغيل','Video and playback','Vidéo et lecture','Video e riproduzione','Vídeo y reproducción'],
['الترتيب الافتراضي','Default sorting','Tri par défaut','Ordinamento predefinito','Orden predeterminado'],
['حجم البوسترات','Poster size','Taille des affiches','Dimensioni poster','Tamaño de pósters'],
['كثافة العرض','Display density','Densité affichage','Densità visualizzazione','Densidad visual'],
['حجم الترجمة','Subtitle size','Taille des sous-titres','Dimensione sottotitoli','Tamaño de subtítulos'],
['صباح الخير','Good morning','Bonjour','Buongiorno','Buenos días'],
['مساء الخير','Good evening','Bonsoir','Buonasera','Buenas noches'],
['المظهر الليلي','Dark mode','Mode sombre','Modalità scura','Modo oscuro'],
['المظهر النهاري','Light mode','Mode clair','Modalità chiara','Modo claro'],
['حفظ الاشتراك','Save subscription','Enregistrer abonnement','Salva abbonamento','Guardar suscripción'],
['اسم الاشتراك','Subscription name','Nom abonnement','Nome abbonamento','Nombre de suscripción'],
['رابط السيرفر','Server URL','Adresse du serveur','URL del server','URL del servidor'],
['اسم المستخدم','Username','Nom d’utilisateur','Nome utente','Usuario'],
['كلمة المرور','Password','Mot de passe','Password','Contraseña'],
['حفظ مفاتيح التقييمات','Save ratings keys','Enregistrer les clés','Salva chiavi valutazioni','Guardar claves de valoraciones'],
['تقييمات الأفلام والمسلسلات الخارجية','External movie and series ratings','Notes externes films et séries','Valutazioni esterne di film e serie','Valoraciones externas de películas y series'],
['حالة فهرسة المكتبة','Library indexing status','État de l’index','Stato indice libreria','Estado de indexación'],
['اختصارات الكيبورد','Keyboard shortcuts','Raccourcis clavier','Scorciatoie tastiera','Atajos de teclado'],
['فتح التحميل','Open download','Ouvrir téléchargement','Apri download','Abrir descarga'],
['مسح المكتمل','Clear completed','Effacer terminés','Rimuovi completati','Borrar completados'],
['إيقاف الكل','Pause all','Tout suspendre','Metti tutti in pausa','Pausar todo'],
['استكمال الكل','Resume all','Tout reprendre','Riprendi tutti','Reanudar todo'],
['عرض المزيد','Show more','Afficher plus','Mostra altro','Mostrar más'],
['مصادر البث البديلة','Alternative sources','Sources alternatives','Fonti alternative','Fuentes alternativas'],
['مركز المشاهدة','Viewing center','Centre de lecture','Centro visione','Centro de visualización'],
['تصدير الإعدادات','Export settings','Exporter les paramètres','Esporta impostazioni','Exportar ajustes'],
['استيراد الإعدادات','Import settings','Importer les paramètres','Importa impostazioni','Importar ajustes']
];
rows.push(...[
 [
  "الميديا",
  "Media",
  "Médias",
  "Media",
  "Multimedia"
 ],
 [
  "الاشتراكات",
  "Subscriptions",
  "Abonnements",
  "Abbonamenti",
  "Suscripciones"
 ],
 [
  "التنزيلات",
  "Downloads",
  "Téléchargements",
  "Download",
  "Descargas"
 ],
 [
  "ابحث في التطبيق",
  "Search the app",
  "Rechercher dans l’application",
  "Cerca nell’app",
  "Buscar en la aplicación"
 ],
 [
  "المكتبة الأوفلاين",
  "Offline library",
  "Bibliothèque hors ligne",
  "Libreria offline",
  "Biblioteca sin conexión"
 ],
 [
  "على الجهاز وGoogle Drive",
  "Device & Google Drive",
  "Appareil et Google Drive",
  "Dispositivo e Google Drive",
  "Dispositivo y Google Drive"
 ],
 [
  "إضافة ملفات",
  "Add files",
  "Ajouter des fichiers",
  "Aggiungi file",
  "Añadir archivos"
 ],
 [
  "ربط مجلد",
  "Connect folder",
  "Associer un dossier",
  "Collega cartella",
  "Vincular carpeta"
 ],
 [
  "ربط Google Drive",
  "Connect Google Drive",
  "Associer Google Drive",
  "Collega Google Drive",
  "Vincular Google Drive"
 ],
 [
  "أضف ملفات فيديو أو مجلدًا من جهازك.",
  "Add videos or a folder from your device.",
  "Ajoutez des vidéos ou un dossier de votre appareil.",
  "Aggiungi video o una cartella dal dispositivo.",
  "Añade vídeos o una carpeta del dispositivo."
 ],
 [
  "لربط Google Drive اختر مجلده المتزامن على ويندوز. اضغط «حفظ دون إنترنت» للاحتفاظ بنسخة مستقلة من الفيديو.",
  "Choose a synced Google Drive folder on Windows. Use “Keep offline” to keep a separate copy of a video.",
  "Choisissez un dossier Google Drive synchronisé sous Windows. Utilisez « Garder hors ligne » pour conserver une copie de la vidéo.",
  "Scegli una cartella Google Drive sincronizzata su Windows. Usa « Conserva offline » per mantenere una copia del video.",
  "Elige una carpeta de Google Drive sincronizada en Windows. Usa « Guardar sin conexión » para conservar una copia del vídeo."
 ],
 [
  "حفظ دون إنترنت",
  "Keep offline",
  "Garder hors ligne",
  "Conserva offline",
  "Guardar sin conexión"
 ],
 [
  "محفوظ على الجهاز",
  "Saved on this device",
  "Enregistré sur cet appareil",
  "Salvato sul dispositivo",
  "Guardado en este dispositivo"
 ],
 [
  "متاح على الجهاز",
  "On this device",
  "Sur cet appareil",
  "Su questo dispositivo",
  "En este dispositivo"
 ],
 [
  "البحث في الملفات",
  "Search files",
  "Rechercher des fichiers",
  "Cerca file",
  "Buscar archivos"
 ],
 [
  "الأقسام",
  "Sections",
  "Sections",
  "Sezioni",
  "Secciones"
 ],
 [
  "إضافة فيديو",
  "Add video",
  "Ajouter une vidéo",
  "Aggiungi video",
  "Añadir vídeo"
 ],
 [
  "مسح القائمة",
  "Clear queue",
  "Vider la file",
  "Svuota coda",
  "Vaciar cola"
 ],
 [
  "حذف من القائمة",
  "Remove from queue",
  "Retirer de la file",
  "Rimuovi dalla coda",
  "Quitar de la cola"
 ],
 [
  "أضف إلى بلايليست",
  "Add to playlist",
  "Ajouter à la liste",
  "Aggiungi alla playlist",
  "Añadir a la lista"
 ],
 [
  "تشغيل البلايليست",
  "Play playlist",
  "Lire la liste",
  "Riproduci playlist",
  "Reproducir lista"
 ],
 [
  "قائمة جديدة",
  "New playlist",
  "Nouvelle liste",
  "Nuova playlist",
  "Nueva lista"
 ],
 [
  "اسم القائمة",
  "Playlist name",
  "Nom de la liste",
  "Nome playlist",
  "Nombre de la lista"
 ],
 [
  "تكبير المشغّل",
  "Restore player",
  "Agrandir le lecteur",
  "Ripristina lettore",
  "Restaurar reproductor"
 ],
 [
  "صورة مصغرة",
  "Mini player",
  "Mini-lecteur",
  "Mini lettore",
  "Minirreproductor"
 ],
 [
  "فهرسة أسماء الحلقات",
  "Index episode titles",
  "Indexer les titres des épisodes",
  "Indicizza i titoli degli episodi",
  "Indexar títulos de episodios"
 ],
 [
  "البحث في المكتبة",
  "Search library",
  "Rechercher dans la bibliothèque",
  "Cerca nella libreria",
  "Buscar en la biblioteca"
 ],
 [
  "البحث في التنزيلات",
  "Search downloads",
  "Rechercher des téléchargements",
  "Cerca nei download",
  "Buscar descargas"
 ],
 [
  "المظهر العام",
  "Appearance",
  "Apparence",
  "Aspetto",
  "Apariencia"
 ],
 [
  "لغة الواجهة",
  "Interface language",
  "Langue de l’interface",
  "Lingua dell’interfaccia",
  "Idioma de la interfaz"
 ],
 [
  "المظهر وتجربة التصفح",
  "Appearance and browsing",
  "Apparence et navigation",
  "Aspetto e navigazione",
  "Apariencia y navegación"
 ],
 [
  "ثيم الهوية",
  "Accent colour",
  "Couleur d’accent",
  "Colore principale",
  "Color de acento"
 ],
 [
  "كثافة العرض",
  "Interface density",
  "Densité d’affichage",
  "Densità interfaccia",
  "Densidad de la interfaz"
 ],
 [
  "حجم البوسترات",
  "Poster size",
  "Taille des affiches",
  "Dimensione locandine",
  "Tamaño de los carteles"
 ],
 [
  "تحميل صور البوسترات",
  "Load poster images",
  "Charger les affiches",
  "Carica le locandine",
  "Cargar carteles"
 ],
 [
  "الانتقالات والحركة",
  "Motion and transitions",
  "Animations et transitions",
  "Animazioni e transizioni",
  "Movimiento y transiciones"
 ],
 [
  "الحلقات",
  "Episodes",
  "Épisodes",
  "Episodi",
  "Episodios"
 ],
 [
  "الكل",
  "All",
  "Tout",
  "Tutti",
  "Todo"
 ],
 [
  "أفلام",
  "Movies",
  "Films",
  "Film",
  "Películas"
 ],
 [
  "مسلسلات",
  "Series",
  "Séries",
  "Serie",
  "Series"
 ],
 [
  "قنوات",
  "Channels",
  "Chaînes",
  "Canali",
  "Canales"
 ],
 [
  "القائمة",
  "Playlist",
  "Liste",
  "Playlist",
  "Lista"
 ],
 [
  "إضافة",
  "Add",
  "Ajouter",
  "Aggiungi",
  "Añadir"
 ],
 [
  "تم الحفظ",
  "Saved",
  "Enregistré",
  "Salvato",
  "Guardado"
 ],
 [
  "اكتب اسم القائمة",
  "Enter a playlist name",
  "Saisissez un nom de liste",
  "Inserisci il nome della playlist",
  "Introduce el nombre de la lista"
 ],
 [
  "القائمة فارغة",
  "The playlist is empty",
  "La liste est vide",
  "La playlist è vuota",
  "La lista está vacía"
 ],
 [
  "إعادة الاتصال",
  "Reconnecting",
  "Reconnexion",
  "Riconnessione",
  "Reconectando"
 ],
 [
  "انقطع نقل الفيديو",
  "The video transfer was interrupted",
  "Le transfert vidéo a été interrompu",
  "Il trasferimento video è stato interrotto",
  "Se ha interrumpido la transferencia de vídeo"
 ],
 [
  "تعذّر فك ترميز الفيديو",
  "The video could not be decoded",
  "Le décodage de la vidéo a échoué",
  "Decodifica video non riuscita",
  "No se pudo decodificar el vídeo"
 ],
 [
  "صيغة الفيديو غير مدعومة",
  "Unsupported video format",
  "Format vidéo non pris en charge",
  "Formato video non supportato",
  "Formato de vídeo no compatible"
 ],
 [
  "المصدر رفض الوصول",
  "The source refused access",
  "La source a refusé l’accès",
  "La sorgente ha negato l’accesso",
  "La fuente denegó el acceso"
 ],
 [
  "الفيديو غير موجود",
  "Video not found",
  "Vidéo introuvable",
  "Video non trovato",
  "Vídeo no encontrado"
 ],
 [
  "تعذّر تحميل البث",
  "The stream could not be loaded",
  "Impossible de charger le flux",
  "Impossibile caricare il flusso",
  "No se pudo cargar la transmisión"
 ],
 [
  "أُغلقت نافذة الفيديو",
  "The video window was closed",
  "La fenêtre vidéo a été fermée",
  "La finestra video è stata chiusa",
  "Se cerró la ventana de vídeo"
 ],
 [
  "تشغيل العنصر التالي تلقائيًا",
  "Automatically play the next item",
  "Lire automatiquement l’élément suivant",
  "Riproduci automaticamente il prossimo elemento",
  "Reproducir automáticamente el siguiente elemento"
 ],
 [
  "القائمة الحالية",
  "Current queue",
  "File actuelle",
  "Coda corrente",
  "Cola actual"
 ],
 [
  "إضافة إلى القائمة",
  "Add to queue",
  "Ajouter à la file",
  "Aggiungi alla coda",
  "Añadir a la cola"
 ],
 [
  "الموسم",
  "Season",
  "Saison",
  "Stagione",
  "Temporada"
 ],
 [
  "الحلقة",
  "Episode",
  "Épisode",
  "Episodio",
  "Episodio"
 ],
 [
  "ملف غير متاح",
  "File unavailable",
  "Fichier indisponible",
  "File non disponibile",
  "Archivo no disponible"
 ]
]);
rows.push(...[["خصص المظهر، والمكتبة، وتجربة المشاهدة. الإعدادات محفوظة على الجهاز.","Your appearance, library and playback preferences are saved on this device.","Les préférences d’affichage, de bibliothèque et de lecture sont enregistrées sur cet appareil.","Le preferenze di aspetto, libreria e riproduzione vengono salvate sul dispositivo.","Las preferencias de apariencia, biblioteca y reproducción se guardan en este dispositivo."],
["تحكم في الألوان وحجم البوسترات وطريقة العرض.","Choose colours, poster size and layout.","Choisissez les couleurs, la taille des affiches et la disposition.","Scegli colori, dimensioni delle locandine e disposizione.","Elige colores, tamaño de los carteles y disposición."],
["Azure Night — ليلي غامق","Azure Night","Azure Nuit","Azure Notte","Azure Noche"],
["Azure Day — نهاري فاتح","Azure Day","Azure Jour","Azure Giorno","Azure Día"],
["Azure Signature · أحمر","Signature red","Rouge signature","Rosso signature","Rojo distintivo"],
["Azure Crimson Violet · أحمر وبنفسجي","Violet","Violet","Viola","Violeta"],
["Azure Arctic · أحمر وأزرق","Arctic blue","Bleu arctique","Blu artico","Azul ártico"],
["Azure Emerald · أحمر وزمردي","Emerald","Émeraude","Smeraldo","Esmeralda"],
["Azure Sunset · أحمر ومرجاني","Coral","Corail","Corallo","Coral"],
["مريح","Comfortable","Confortable","Comoda","Cómoda"],
["مضغوط","Compact","Compacte","Compatta","Compacta"],
["واسع","Spacious","Espacée","Ampia","Amplia"],
["صغير","Small","Petit","Piccola","Pequeño"],
["متوسط","Medium","Moyen","Media","Mediano"],
["كبير","Large","Grand","Grande","Grande"],
["تعطيلها يوفر بيانات ويسرّع تصفح القوائم الضخمة","Turn off to use less data when browsing large lists.","Désactivez pour économiser des données dans les longues listes.","Disattiva per consumare meno dati negli elenchi lunghi.","Desactívalo para consumir menos datos en listas largas."],
["تقليلها قد يحسّن الأداء على الأجهزة القديمة","Reduce motion on older devices.","Réduisez les animations sur les appareils anciens.","Riduci le animazioni sui dispositivi meno recenti.","Reduce las animaciones en dispositivos antiguos."],
["إظهار شارات LIVE / MOVIE","Show media type on cards","Afficher le type de média sur les affiches","Mostra il tipo sulle schede","Mostrar el tipo en las tarjetas"],
["إظهار شوهد مؤخرًا بالرئيسية","Show recently watched on Home","Afficher les lectures récentes à l’accueil","Mostra gli ultimi titoli visti nella home","Mostrar vistos recientemente en Inicio"],
["إظهار بانر الترحيب الكبير","Show the featured title on Home","Afficher le titre à la une à l’accueil","Mostra il titolo in evidenza nella home","Mostrar el título destacado en Inicio"],
["شكل بوستر القنوات","Channel artwork shape","Format des affiches de chaînes","Forma delle copertine dei canali","Forma de las portadas de canales"],
["طولي","Portrait","Portrait","Verticale","Vertical"],
["مربع","Square","Carré","Quadrata","Cuadrada"],
["المكتبة والأداء","Library and performance","Bibliothèque et performances","Libreria e prestazioni","Biblioteca y rendimiento"],
["التحكم في عدد النتائج والتخزين المؤقت والترتيب.","Set result counts, caching and sort order.","Réglez le nombre de résultats, le cache et le tri.","Imposta numero di risultati, cache e ordine.","Configura los resultados, la caché y el orden."],
["الترتيب الافتراضي","Default sorting","Tri par défaut","Ordinamento predefinito","Orden predeterminado"],
["ترتيب مزود الخدمة","Provider order","Ordre du fournisseur","Ordine del fornitore","Orden del proveedor"],
["الاسم أ ← ي","Title A–Z","Titre A–Z","Titolo A–Z","Título A–Z"],
["الاسم ي ← أ","Title Z–A","Titre Z–A","Titolo Z–A","Título Z–A"],
["الأحدث أولًا","Newest first","Plus récents","Più recenti","Más recientes"],
["الأقدم أولًا","Oldest first","Plus anciens","Meno recenti","Más antiguos"],
["الأعلى تقييمًا","Highest rated","Les mieux notés","Voto più alto","Mejor valorados"],
["عدد العناصر في الصفحة","Items per page","Éléments par page","Elementi per pagina","Elementos por página"],
["صلاحية بيانات المكتبة","Library cache lifetime","Durée de conservation du cache","Durata della cache","Duración de la caché"],
["إظهار المفضلة أولًا في القوائم","Show favourites first","Afficher les favoris en premier","Mostra prima i preferiti","Mostrar favoritos primero"],
["عرض شريط التصنيفات","Show categories","Afficher les catégories","Mostra categorie","Mostrar categorías"],
["الفيديو والتشغيل","Video and playback","Vidéo et lecture","Video e riproduzione","Vídeo y reproducción"],
["خيارات حقيقية للتحكم في المشاهدة ومخزون الفيديو.","Set playback, buffering and subtitle preferences.","Réglez la lecture, la mémoire tampon et les sous-titres.","Configura riproduzione, buffering e sottotitoli.","Configura la reproducción, el búfer y los subtítulos."],
["بدء تشغيل الفيديو تلقائيًا","Start videos automatically","Démarrer les vidéos automatiquement","Avvia automaticamente i video","Iniciar vídeos automáticamente"],
["محرك الفيديو المفضل","Preferred player engine","Moteur de lecture préféré","Motore video preferito","Motor de vídeo preferido"],
["تلقائي — MPV للصيغ الصعبة","Automatic · MPV for other formats","Automatique · MPV pour les autres formats","Automatico · MPV per altri formati","Automático · MPV para otros formatos"],
["HTML5 / HLS داخل Azure","HTML5 / HLS in Azure","HTML5 / HLS dans Azure","HTML5 / HLS in Azure","HTML5 / HLS en Azure"],
["MPV لنظام Windows","MPV for Windows","MPV pour Windows","MPV per Windows","MPV para Windows"],
["دمج صورة MPV داخل نافذة Azure (تجريبي)","Embed MPV in Azure","Intégrer MPV dans Azure","Integra MPV in Azure","Integrar MPV en Azure"],
["استكمال المشاهدة من آخر نقطة","Resume from the last position","Reprendre à la dernière position","Riprendi dall’ultima posizione","Continuar desde la última posición"],
["للأفلام والحلقات المسجلة فقط","Movies and episodes","Films et épisodes","Film ed episodi","Películas y episodios"],
["السرعة الافتراضية","Playback speed","Vitesse de lecture","Velocità di riproduzione","Velocidad de reproducción"],
["الصوت الافتراضي","Default volume","Volume par défaut","Volume predefinito","Volumen predeterminado"],
["صامت","Muted","Muet","Silenzioso","Silencio"],
["مدة التقديم أو التأخير","Seek interval","Intervalle de saut","Intervallo di salto","Intervalo de salto"],
["الجودة الافتراضية للبث HLS","HLS quality","Qualité HLS","Qualità HLS","Calidad HLS"],
["تلقائي — تكيف مع سرعة الإنترنت","Automatic · adaptive","Automatique · adaptatif","Automatico · adattivo","Automática · adaptativa"],
["أعلى جودة متاحة","Highest available","Qualité maximale","Massima disponibile","Máxima disponible"],
["توفير بيانات — أقل جودة","Data saver · lowest","Économie de données","Risparmio dati","Ahorro de datos"],
["حتى 720p","Up to 720p","Jusqu’à 720p","Fino a 720p","Hasta 720p"],
["حتى 1080p","Up to 1080p","Jusqu’à 1080p","Fino a 1080p","Hasta 1080p"],
["التخزين المؤقت HLS","HLS buffer","Tampon HLS","Buffer HLS","Búfer HLS"],
["سريع — ذاكرة أقل","Fast · smaller buffer","Rapide · tampon réduit","Rapido · buffer ridotto","Rápido · búfer reducido"],
["متوازن — موصى به","Balanced","Équilibré","Bilanciato","Equilibrado"],
["ثابت — تخزين أكبر","Stable · larger buffer","Stable · tampon élargi","Stabile · buffer maggiore","Estable · búfer mayor"],
["وضع تقليل تأخير البث المباشر","Low-latency live TV","Direct à faible latence","TV live a bassa latenza","Directo de baja latencia"],
["قد يزيد التقطّع في بعض الشبكات","Needs a stable connection.","Une connexion stable est nécessaire.","Richiede una connessione stabile.","Requiere una conexión estable."],
["عرض معلومات البث عند التشغيل","Show stream information","Afficher les informations du flux","Mostra informazioni sul flusso","Mostrar información de la transmisión"],
["الدقة ومعدل السرعة وحالة التخزين","Resolution, speed and buffer","Résolution, vitesse et tampon","Risoluzione, velocità e buffer","Resolución, velocidad y búfer"],
["حجم الترجمة","Subtitle size","Taille des sous-titres","Dimensione sottotitoli","Tamaño de subtítulos"],
["ملاءمة الفيديو للشاشة","Video fit","Ajustement vidéo","Adattamento video","Ajuste de vídeo"],
["كامل الإطار بدون قص","Fit inside frame","Ajuster au cadre","Adatta al riquadro","Ajustar al marco"],
["ملء الإطار مع قص الأطراف","Fill and crop","Remplir et rogner","Riempi e ritaglia","Rellenar y recortar"],
["تمديد الصورة","Stretch","Étirer","Estendi","Estirar"],
["إيقاف الفيديو عند تصغير النافذة","Pause when minimised","Mettre en pause lors de la réduction","Pausa quando ridotto a icona","Pausar al minimizar"],
["إظهار تعليمات الاختصارات أسفل المشغل","Show player shortcut hints","Afficher les raccourcis du lecteur","Mostra scorciatoie del lettore","Mostrar atajos del reproductor"],
["التأكيد قبل حذف أي اشتراك","Confirm before deleting a subscription","Confirmer la suppression d’un abonnement","Conferma prima di eliminare un abbonamento","Confirmar antes de eliminar una suscripción"],
["إبقاء نافذة Azure فوق البرامج الأخرى","Keep Azure on top","Garder Azure au premier plan","Tieni Azure in primo piano","Mantener Azure encima"],
["Windows EXE فقط","Windows desktop","Application Windows","Desktop Windows","Escritorio de Windows"],
["تظهر النبذة والتقييمات المتاحة تلقائيًا. إضافة مفاتيح TMDb وOMDb تتيح مصادر إضافية.","Available ratings and synopses appear automatically. Add TMDb and OMDb keys for more sources.","Les notes et résumés disponibles s’affichent automatiquement. Ajoutez des clés TMDb et OMDb pour plus de sources.","I voti e le trame disponibili appaiono automaticamente. Aggiungi chiavi TMDb e OMDb per altre fonti.","Las valoraciones y sinopsis disponibles aparecen automáticamente. Añade claves de TMDb y OMDb para obtener más fuentes."],
["يُحفظ فهرس العناوين على الجهاز لتسريع التصفح.","The title index is saved on this device for faster browsing.","L’index des titres est enregistré sur cet appareil pour accélérer la navigation.","L’indice dei titoli è salvato sul dispositivo per velocizzare la navigazione.","El índice de títulos se guarda en este dispositivo para acelerar la navegación."],
["مصدر النبذة","Synopsis source","Source du résumé","Fonte della trama","Fuente de la sinopsis"],
["تقييمات الأفلام والمسلسلات الخارجية","Movie and series metadata","Données des films et séries","Dati di film e serie","Datos de películas y series"],
["حفظ مفاتيح التقييمات","Save metadata keys","Enregistrer les clés","Salva chiavi","Guardar claves"],
["مفعّل","Enabled","Activé","Attivo","Activado"],
["غير مفعّل","Off","Désactivé","Disattivo","Desactivado"],
["اختصارات الكيبورد","Keyboard shortcuts","Raccourcis clavier","Scorciatoie da tastiera","Atajos de teclado"],
["حالة فهرسة المكتبة","Library index status","État de l’index","Stato dell’indice","Estado del índice"],
["24 — اقتصادي","24","24","24","24"],
["36 — سريع","36","36","36","36"],
["60 — متوازن","60","60","60","60"],
["96 — موسّع","96","96","96","96"],
["120 — أقصى عدد","120","120","120","120"],
["دقيقة","1 min","1 min","1 min","1 min"],
["5 دقائق","5 min","5 min","5 min","5 min"],
["10 دقائق","10 min","10 min","10 min","10 min"],
["20 دقيقة","20 min","20 min","20 min","20 min"],
["30 دقيقة","30 min","30 min","30 min","30 min"],
["5 ثوانٍ","5 s","5 s","5 s","5 s"],
["10 ثوانٍ","10 s","10 s","10 s","10 s"],
["15 ثانية","15 s","15 s","15 s","15 s"],
["30 ثانية","30 s","30 s","30 s","30 s"]]);
rows.push(...[["إضافة إلى البلايليست", "Add to playlist", "Ajouter à la playlist", "Aggiungi alla playlist", "Añadir a la lista"], ["تقييم المزود", "Provider rating", "Note du fournisseur", "Voto del fornitore", "Puntuación del proveedor"], ["غير مُقيّم", "Unrated", "Sans note", "Senza voto", "Sin puntuación"], ["العنصر السابق", "Previous item", "Élément précédent", "Elemento precedente", "Elemento anterior"], ["سطوع الفيديو", "Video brightness", "Luminosité vidéo", "Luminosità video", "Brillo de vídeo"], ["جاري البحث…", "Searching…", "Recherche…", "Ricerca…", "Buscando…"], ["تعذر البحث في بعض الاشتراكات", "Some subscriptions could not be searched", "Recherche impossible dans certains abonnements", "Alcuni abbonamenti non rispondono", "Algunas suscripciones no respondieron"], ["إنشاء مجلد", "Create folder", "Créer un dossier", "Crea cartella", "Crear carpeta"], ["اسم المجلد", "Folder name", "Nom du dossier", "Nome cartella", "Nombre de carpeta"], ["اسم الفيديو", "Video name", "Nom de la vidéo", "Nome del video", "Nombre del vídeo"], ["المجلد", "Folder", "Dossier", "Cartella", "Carpeta"], ["التصنيف", "Category", "Catégorie", "Categoria", "Categoría"], ["كل المجلدات", "All folders", "Tous les dossiers", "Tutte le cartelle", "Todas las carpetas"], ["كل التصنيفات", "All categories", "Toutes les catégories", "Tutte le categorie", "Todas las categorías"], ["بدون مجلد", "No folder", "Sans dossier", "Senza cartella", "Sin carpeta"], ["فيديو شخصي", "Personal video", "Vidéo personnelle", "Video personale", "Vídeo personal"], ["تنظيم", "Organize", "Organiser", "Organizza", "Organizar"], ["إزالة", "Remove", "Retirer", "Rimuovi", "Quitar"], ["إزالة من المكتبة", "Remove from library", "Retirer de la bibliothèque", "Rimuovi dalla libreria", "Quitar de la biblioteca"], ["سيبقى الملف الأصلي في مكانه.", "The original file stays in its location.", "Le fichier original reste en place.", "Il file originale resta al suo posto.", "El archivo original permanece en su sitio."], ["لا توجد فيديوهات في هذا العرض", "No videos in this view", "Aucune vidéo dans cette vue", "Nessun video in questa vista", "No hay vídeos en esta vista"], ["تسجيل الدخول بحساب Google", "Sign in with Google", "Se connecter avec Google", "Accedi con Google", "Acceder con Google"], ["سجّل الدخول بحساب Google لتصفح الفيديوهات وحفظ نسخة للمشاهدة دون إنترنت.", "Sign in with Google to browse videos and save an offline copy.", "Connectez-vous à Google pour parcourir les vidéos et enregistrer une copie hors ligne.", "Accedi a Google per sfogliare i video e salvarli offline.", "Accede a Google para ver tus vídeos y guardar una copia sin conexión."], ["أكمل تسجيل الدخول في المتصفح ثم ارجع للتطبيق.", "Finish signing in in your browser, then return to the app.", "Terminez la connexion dans le navigateur, puis revenez ici.", "Completa l’accesso nel browser e torna qui.", "Completa el acceso en el navegador y regresa a la aplicación."], ["هذا المجلد فارغ", "This folder is empty", "Ce dossier est vide", "Questa cartella è vuota", "Esta carpeta está vacía"], ["فصل الحساب", "Disconnect account", "Déconnecter le compte", "Disconnetti account", "Desconectar cuenta"], ["جارٍ الحفظ", "Saving…", "Enregistrement…", "Salvataggio…", "Guardando…"], ["Google Drive · محفوظ على الجهاز", "Google Drive · saved on this device", "Google Drive · enregistré sur cet appareil", "Google Drive · salvato sul dispositivo", "Google Drive · guardado en este dispositivo"]]);
rows.push(...[
 ["لغة الكلام","Spoken language","Langue parlée","Lingua parlata","Idioma hablado"],
 ["تعذر تحميل بعض المواسم","Some seasons could not be loaded","Certaines saisons sont indisponibles","Alcune stagioni non sono disponibili","No se pudieron cargar algunas temporadas"],
 [
  "بحث بالصوت",
  "Voice search",
  "Recherche vocale",
  "Ricerca vocale",
  "Búsqueda por voz"
 ],
 [
  "إنهاء التسجيل والبحث",
  "Finish and search",
  "Terminer et chercher",
  "Termina e cerca",
  "Terminar y buscar"
 ],
 [
  "إلغاء تحويل الصوت",
  "Cancel transcription",
  "Annuler la transcription",
  "Annulla trascrizione",
  "Cancelar transcripción"
 ],
 [
  "البحث الصوتي متاح في تطبيق ويندوز",
  "Voice search is available in the Windows app",
  "La recherche vocale est disponible dans l’application Windows",
  "Ricerca vocale disponibile nell’app Windows",
  "La búsqueda por voz está disponible en la aplicación de Windows"
 ],
 [
  "جاري فتح الميكروفون…",
  "Opening microphone…",
  "Ouverture du microphone…",
  "Apertura del microfono…",
  "Abriendo el micrófono…"
 ],
 [
  "جاري تحويل الصوت إلى كتابة…",
  "Transcribing…",
  "Transcription…",
  "Trascrizione…",
  "Transcribiendo…"
 ],
 [
  "لم أسمع كلامًا واضحًا. حاول مرة أخرى.",
  "No clear speech detected. Try again.",
  "Aucune parole détectée. Réessayez.",
  "Nessuna voce rilevata. Riprova.",
  "No se detectó voz clara. Inténtalo de nuevo."
 ],
 [
  "تعذر تحويل الصوت إلى كتابة",
  "Transcription failed",
  "Échec de la transcription",
  "Trascrizione non riuscita",
  "Error de transcripción"
 ],
 [
  "تعذر تشغيل الميكروفون",
  "Microphone unavailable",
  "Microphone indisponible",
  "Microfono non disponibile",
  "Micrófono no disponible"
 ],
 [
  "اتكلم، واضغط الميكروفون لإنهاء التسجيل",
  "Speak, then press the microphone to finish",
  "Parlez puis appuyez sur le micro pour terminer",
  "Parla e premi il microfono per terminare",
  "Habla y pulsa el micrófono para terminar"
 ],
 [
  "اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز",
  "Allow microphone access in Windows settings",
  "Autorisez le microphone dans Windows",
  "Consenti il microfono nelle impostazioni di Windows",
  "Permite el micrófono en la configuración de Windows"
 ],
 [
  "النبذة الكاملة",
  "Full synopsis",
  "Synopsis complet",
  "Trama completa",
  "Sinopsis completa"
 ],
 [
  "جاري جلب النبذة…",
  "Loading synopsis…",
  "Chargement du synopsis…",
  "Caricamento trama…",
  "Cargando sinopsis…"
 ],
 [
  "النبذة غير متاحة بهذه اللغة",
  "Synopsis unavailable in this language",
  "Synopsis indisponible dans cette langue",
  "Trama non disponibile in questa lingua",
  "Sinopsis no disponible en este idioma"
 ],
 [
  "عرض النبذة بلغتها الأصلية",
  "Show original synopsis",
  "Afficher le synopsis original",
  "Mostra la trama originale",
  "Mostrar la sinopsis original"
 ],
 [
  "ترشيح حسب القصة",
  "Recommended by plot",
  "Suggestion selon l’intrigue",
  "Consiglio in base alla trama",
  "Sugerencia por argumento"
 ],
 [
  "مطابقة للوصف",
  "Description match",
  "Correspond au descriptif",
  "Corrisponde alla descrizione",
  "Coincide con la descripción"
 ],
 [
  "فهرسة النبذات",
  "Indexing synopses",
  "Indexation des synopsis",
  "Indicizzazione delle trame",
  "Indexando sinopsis"
 ],
 [
  "فهرسة النبذات مستمرة",
  "Synopsis indexing is still in progress",
  "L’indexation des synopsis continue",
  "Indicizzazione delle trame in corso",
  "La indexación de sinopsis continúa"
 ],
 [
  "غير متاح",
  "Unavailable",
  "Indisponible",
  "Non disponibile",
  "No disponible"
 ],
 [
  "رفع إلى Google Drive",
  "Upload to Google Drive",
  "Importer dans Google Drive",
  "Carica su Google Drive",
  "Subir a Google Drive"
 ],
 [
  "سيُحفظ الفيديو في مجلد Azure IPTV Studio داخل حسابك.",
  "The video will be saved in your Azure IPTV Studio folder.",
  "La vidéo sera enregistrée dans votre dossier Azure IPTV Studio.",
  "Il video sarà salvato nella tua cartella Azure IPTV Studio.",
  "El vídeo se guardará en tu carpeta Azure IPTV Studio."
 ],
 [
  "بدء الرفع",
  "Start upload",
  "Lancer l’importation",
  "Avvia caricamento",
  "Iniciar subida"
 ],
 [
  "السماح بالرفع",
  "Allow uploads",
  "Autoriser l’importation",
  "Consenti caricamenti",
  "Permitir subidas"
 ],
 [
  "النسخة موجودة في Google Drive",
  "Already in Google Drive",
  "Déjà dans Google Drive",
  "Già in Google Drive",
  "Ya está en Google Drive"
 ],
 [
  "اكتمل الرفع إلى Google Drive",
  "Uploaded to Google Drive",
  "Importé dans Google Drive",
  "Caricato su Google Drive",
  "Subido a Google Drive"
 ],
 [
  "أُلغي الرفع",
  "Upload cancelled",
  "Importation annulée",
  "Caricamento annullato",
  "Subida cancelada"
 ]
]);
rows.push(...[["تحريك لأعلى","Move up","Déplacer vers le haut","Sposta su","Subir"],["تحريك لأسفل","Move down","Déplacer vers le bas","Sposta giù","Bajar"],["إخفاء اللوحة الجانبية","Hide sidebar","Masquer le panneau","Nascondi pannello","Ocultar panel"],["المظهر النهاري","Light theme","Thème clair","Tema chiaro","Tema claro"],["المظهر الليلي","Dark theme","Thème sombre","Tema scuro","Tema oscuro"],["البحث بالصوت","Voice search","Recherche vocale","Ricerca vocale","Búsqueda por voz"],["بحث في قائمة التشغيل","Search playlist","Rechercher dans la liste","Cerca nella playlist","Buscar en la lista"]]);
rows.push(["تحديد","Select","Sélectionner","Seleziona","Seleccionar"],["ترتيب","Reorder","Réorganiser","Riordina","Reordenar"],["حذف المحدد","Remove selected","Supprimer la sélection","Rimuovi selezionati","Eliminar selección"]);
// Downloads page, "up next" and the details page.
rows.push(
 ["صور الممثلين", "Cast photos", "Photos des acteurs", "Foto del cast", "Fotos del reparto"],
 ["أضف للمفضلة", "Add to favorites", "Ajouter aux favoris", "Aggiungi ai preferiti", "Añadir a favoritos"],
 ["في المفضلة", "In favorites", "Dans les favoris", "Nei preferiti", "En favoritos"],
 ["جارية", "running", "en cours", "in corso", "en curso"],
 ["في الانتظار", "waiting", "en attente", "in attesa", "en espera"],
 ["متوقفة", "paused", "en pause", "in pausa", "en pausa"],
 ["باقي", "Left:", "Reste :", "Restano:", "Quedan:"],
 ["للملفات الجارية", "for running files", "pour les fichiers en cours", "per i file in corso", "para los archivos en curso"],
 ["مفيش تنزيل شغال دلوقتي", "No downloads running", "Aucun téléchargement en cours", "Nessun download in corso", "No hay descargas en curso"],
 ["الجارية", "Active", "En cours", "Attivi", "Activas"],
 ["المكتملة", "Completed", "Terminés", "Completati", "Completadas"],
 ["الفاشلة", "Failed", "Échoués", "Non riusciti", "Fallidas"],
 ["من", "of", "sur", "di", "de"],
 ["جارِ الاتصال", "Connecting", "Connexion", "Connessione", "Conectando"],
 ["الدور", "No.", "N°", "N.", "N.º"],
 ["متوقف مؤقتًا", "Paused", "En pause", "In pausa", "En pausa"],
 ["جارِ الإيقاف", "Pausing", "Mise en pause", "Messa in pausa", "Pausando"],
 ["جارِ الإلغاء", "Cancelling", "Annulation", "Annullamento", "Cancelando"],
 ["ملغي", "Cancelled", "Annulé", "Annullato", "Cancelado"],
 ["اكتمل", "Completed", "Terminé", "Completato", "Completado"],
 ["تشغيل", "Play", "Lire", "Riproduci", "Reproducir"],
 ["فتح مكان الملف", "Show in folder", "Afficher dans le dossier", "Mostra nella cartella", "Mostrar en carpeta"],
 ["إزالة من السجل", "Remove from history", "Retirer de l’historique", "Rimuovi dalla cronologia", "Quitar del historial"],
 ["استكمال", "Resume", "Reprendre", "Riprendi", "Reanudar"],
 ["حاول تاني", "Try again", "Réessayer", "Riprova", "Reintentar"],
 ["إلغاء", "Cancel", "Annuler", "Annulla", "Cancelar"],
 ["غيّر الترتيب: اسحب، أو استخدم السهمين", "Reorder: drag, or use the arrow keys", "Réordonner : glisser ou flèches", "Riordina: trascina o usa le frecce", "Reordenar: arrastra o usa las flechas"],
 ["حلقات فشلت", "failed", "échoués", "non riusciti", "fallidos"],
 ["حلقات", "episodes", "épisodes", "episodi", "episodios"],
 ["عرض الحلقات", "Show episodes", "Afficher les épisodes", "Mostra episodi", "Mostrar episodios"],
 ["بيدوّر على تحديث", "checking for updates", "recherche de mise à jour", "ricerca aggiornamenti", "buscando actualizaciones"],
 ["التحديث ما كملش", "update failed", "échec de la mise à jour", "aggiornamento non riuscito", "actualización fallida"],
 ["محدّث", "up to date", "à jour", "aggiornato", "actualizado"],
 ["دوّر على تحديث دلوقتي", "Check for updates now", "Rechercher une mise à jour", "Cerca aggiornamenti", "Buscar actualizaciones"],
 ["إضافة قائمة", "Add list", "Ajouter une liste", "Aggiungi elenco", "Añadir lista"],
 ["إعدادات التنزيل", "Download settings", "Réglages de téléchargement", "Impostazioni download", "Ajustes de descarga"],
 ["ملفات في نفس الوقت", "Files at once", "Fichiers simultanés", "File contemporanei", "Archivos a la vez"],
 ["حد السرعة لكل ملف", "Speed limit per file", "Limite de vitesse par fichier", "Limite di velocità per file", "Límite de velocidad por archivo"],
 ["غير محدود", "Unlimited", "Illimité", "Illimitato", "Sin límite"],
 ["محاولات تلقائية", "Automatic retries", "Tentatives automatiques", "Tentativi automatici", "Reintentos automáticos"],
 ["مسح المكتمل من السجل", "Clear completed from history", "Effacer les terminés", "Cancella completati", "Borrar completadas"],
 ["مفيش تنزيلات في القسم ده", "No downloads here", "Aucun téléchargement ici", "Nessun download qui", "No hay descargas aquí"],
 ["التنزيل بيكمل والنافذة مصغرة، والجهاز مش هينام طول ما فيه تنزيل", "Downloads continue while the window is minimized, and the computer stays awake until they finish", "Les téléchargements continuent fenêtre réduite et l’ordinateur reste éveillé", "I download continuano a finestra ridotta e il computer resta attivo", "Las descargas siguen con la ventana minimizada y el equipo no se suspende"],
 ["الاشتراك رفض الاتصال. غالبًا شغال على جهاز تاني.", "The subscription refused the connection. It’s probably in use on another device.", "L’abonnement a refusé la connexion. Il est sans doute utilisé ailleurs.", "L’abbonamento ha rifiutato la connessione. Forse è in uso altrove.", "La suscripción rechazó la conexión. Quizá se usa en otro dispositivo."],
 ["الملف مش موجود عند المزوّد دلوقتي.", "The provider doesn’t have this file right now.", "Le fournisseur n’a pas ce fichier.", "Il fornitore non ha questo file.", "El proveedor no tiene este archivo."],
 ["سيرفر الاشتراك مش بيرد دلوقتي.", "The provider’s server isn’t responding.", "Le serveur ne répond pas.", "Il server non risponde.", "El servidor no responde."],
 ["مفيش مساحة كفاية على القرص.", "Not enough disk space.", "Espace disque insuffisant.", "Spazio su disco insufficiente.", "No hay espacio en el disco."],
 ["ويندوز منع الكتابة في فولدر الحفظ.", "Windows blocked writing to the save folder.", "Windows a bloqué l’écriture dans le dossier.", "Windows ha bloccato la scrittura nella cartella.", "Windows bloqueó la escritura en la carpeta."],
 ["الاتصال قطع أثناء التنزيل.", "The connection dropped.", "La connexion a été coupée.", "La connessione è caduta.", "Se cortó la conexión."],
 ["التنزيل وقف من غير سبب واضح.", "The download stopped for an unknown reason.", "Arrêt pour une raison inconnue.", "Interrotto per un motivo sconosciuto.", "Se detuvo por un motivo desconocido."],
 ["الملف مش متاح للتشغيل", "This file can’t be played", "Lecture impossible", "File non riproducibile", "No se puede reproducir"],
 ["قراءة المزيد", "Read more", "Lire la suite", "Leggi tutto", "Leer más"],
 ["عرض أقل", "Show less", "Réduire", "Mostra meno", "Mostrar menos"],
 ["بطولة", "Cast", "Distribution", "Cast", "Reparto"],
 ["تنزيل", "Download", "Télécharger", "Scarica", "Descargar"],
 ["للقائمة", "Add to list", "Ajouter à la liste", "Aggiungi all’elenco", "Añadir a la lista"],
 ["حفظ ملف M3U", "Save M3U file", "Enregistrer un fichier M3U", "Salva file M3U", "Guardar archivo M3U"],
 ["تصحيح بيانات العمل", "Correct details", "Corriger les informations", "Correggi i dati", "Corregir datos"]
);
const keys=['ar','en','fr','it','es'];
export const TRANSLATIONS=Object.fromEntries(keys.map((lang,index)=>[lang,Object.fromEntries(rows.map(row=>[row[0],row[index]]))]));
export function translateLabel(text, lang='ar'){return TRANSLATIONS[lang]?.[text]||text;}
const textOrigins=new WeakMap();
const attributeOrigins=new WeakMap();
const avoid='[dir="auto"],.media-meta,.media-card,.episode-label,.media-grid,.nova-featured-content h2,.nova-unified-card,.nova-cinema-copy h2,.cinema-description,.profile-list,.nova-playback-sources';
export function translateInterface(root,lang='ar'){
  if(!root||!keys.includes(lang))return;
  const lookup=TRANSLATIONS[lang];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
    const parent=node.parentElement;
    if(!parent||parent.closest(avoid)||['SCRIPT','STYLE','TEXTAREA','INPUT'].includes(parent.tagName))continue;
    const raw=textOrigins.get(node)??node.nodeValue;
    if(!textOrigins.has(node))textOrigins.set(node,raw);
    const core=raw.trim();
    if(!core||!TRANSLATIONS.ar[core])continue;
    const translation=lookup[core]||core;
    const lead=raw.match(/^\s*/)?.[0]||'',tail=raw.match(/\s*$/)?.[0]||'';
    if(node.nodeValue!==lead+translation+tail)node.nodeValue=lead+translation+tail;
  }
  const selector='[aria-label],[title],[placeholder]';
  const controls=[...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll(selector)];
  for(const el of controls){
    for(const attr of ['aria-label','title','placeholder']){
      const value=el.getAttribute(attr);
      if(!value)continue;
      let origins=attributeOrigins.get(el);
      const previous=origins?.[attr];
      const source=previous?.rendered===value?previous.source:value;
      const rendered=lookup[source];
      if(!rendered)continue;
      if(!origins)attributeOrigins.set(el,origins={});
      origins[attr]={source,rendered};
      if(value!==rendered)el.setAttribute(attr,rendered);
    }
  }
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{
    const original=el.dataset.i18nPlaceholder;
    el.placeholder=lookup[original]||original;
  });
}
