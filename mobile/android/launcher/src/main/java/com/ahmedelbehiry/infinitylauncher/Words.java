package com.ahmedelbehiry.infinitylauncher;

import java.util.Map;

/** The few words of the first screen, in the five languages of the app. */
final class Words {
    private static final String[] TONGUES = {"ar", "en", "fr", "it", "es"};
    private static final Map<String, String[]> ALL = Map.ofEntries(
            Map.entry("go", new String[]{"متابعة", "Continue", "Continuer", "Continua", "Continuar"}),
            Map.entry("open", new String[]{"فتح", "Open", "Ouvrir", "Apri", "Abrir"}),
            Map.entry("begin", new String[]{"فتح Infinity Studio", "Open Infinity Studio", "Ouvrir Infinity Studio", "Apri Infinity Studio", "Abrir Infinity Studio"}),
            Map.entry("stopped", new String[]{"توقف عند الدقيقة %1$s، متبقي %2$s دقيقة", "Stopped at minute %1$s, %2$s minutes left", "Arrêté à la minute %1$s, il reste %2$s minutes", "Fermo al minuto %1$s, mancano %2$s minuti", "Parado en el minuto %1$s, quedan %2$s minutos"}),
            Map.entry("episode", new String[]{"الموسم %1$s، الحلقة %2$s", "Season %1$s, episode %2$s", "Saison %1$s, épisode %2$s", "Stagione %1$s, episodio %2$s", "Temporada %1$s, episodio %2$s"}),
            Map.entry("inputs", new String[]{"المداخل", "Inputs", "Entrées", "Ingressi", "Entradas"}),
            Map.entry("all", new String[]{"كل التطبيقات", "All apps", "Toutes les applis", "Tutte le app", "Todas las apps"}),
            Map.entry("find", new String[]{"بحث", "Search", "Rechercher", "Cerca", "Buscar"}),
            Map.entry("net", new String[]{"الشبكة", "Network", "Réseau", "Rete", "Red"}),
            Map.entry("set", new String[]{"الإعدادات", "Settings", "Réglages", "Impostazioni", "Ajustes"}),
            Map.entry("first", new String[]{"اجعلها الواجهة الأساسية", "Make this the home screen", "En faire l'écran d'accueil", "Usa come schermata iniziale", "Usar como pantalla de inicio"}),
            Map.entry("first-said", new String[]{"اختر Infinity Home من القائمة", "Choose Infinity Home in the list", "Choisissez Infinity Home dans la liste", "Scegli Infinity Home nell'elenco", "Elige Infinity Home en la lista"}),
            Map.entry("hand-said", new String[]{"فعل Infinity Studio في صفحة إمكانية الوصول، ليفتح زر الشاشة الرئيسية هنا", "Turn on Infinity Studio under Accessibility, and the Home button opens here", "Activez Infinity Studio dans Accessibilité, et le bouton Accueil ouvrira cet écran", "Attiva Infinity Studio in Accessibilità e il tasto Home aprirà questa schermata", "Activa Infinity Studio en Accesibilidad y el botón Inicio abrirá esta pantalla"}),
            Map.entry("tv", new String[]{"إعدادات التلفاز", "TV settings", "Réglages de la télé", "Impostazioni TV", "Ajustes de la tele"}),
            Map.entry("mind", new String[]{"المساعد", "Assistant", "Assistant", "Assistente", "Asistente"}),
            Map.entry("power", new String[]{"إيقاف التلفاز", "Turn the TV off", "Éteindre la télé", "Spegni la TV", "Apagar la tele"}),
            Map.entry("begun", new String[]{"تابع المشاهدة", "Continue watching", "Reprendre", "Continua a guardare", "Seguir viendo"}),
            Map.entry("chans", new String[]{"قنواتك", "Your channels", "Vos chaînes", "I tuoi canali", "Tus canales"}),
            Map.entry("movies", new String[]{"الأفلام", "Films", "Films", "Film", "Películas"}),
            Map.entry("series", new String[]{"المسلسلات", "Series", "Séries", "Serie", "Series"}),
            Map.entry("live", new String[]{"القنوات", "Channels", "Chaînes", "Canali", "Canales"}),
            Map.entry("sports", new String[]{"الرياضة", "Sports", "Sports", "Sport", "Deportes"}),
            Map.entry("lists", new String[]{"القوائم", "Playlists", "Listes", "Playlist", "Listas"}),
            Map.entry("panel", new String[]{"لوحة التحكم", "TV controls", "Commandes de la télé", "Comandi della TV", "Controles de la tele"}),
            Map.entry("sound", new String[]{"الصوت", "Volume", "Volume", "Volume", "Volumen"}),
            Map.entry("quiet", new String[]{"صامت", "Muted", "Muet", "Muto", "Silencio"}),
            Map.entry("sleep", new String[]{"مؤقت السكون", "Sleep timer", "Minuterie de veille", "Timer di spegnimento", "Temporizador"}),
            Map.entry("never", new String[]{"متوقف", "Off", "Désactivée", "Spento", "Apagado"}),
            Map.entry("minutes", new String[]{"%1$s دقيقة", "%1$s minutes", "%1$s minutes", "%1$s minuti", "%1$s minutos"}),
            Map.entry("wifi", new String[]{"Wi-Fi", "Wi-Fi", "Wi-Fi", "Wi-Fi", "Wi-Fi"}),
            Map.entry("cable", new String[]{"سلكي", "Cable", "Câble", "Cavo", "Cable"}),
            Map.entry("offline", new String[]{"لا يوجد اتصال", "No internet", "Pas d'internet", "Niente internet", "Sin internet"}),
            Map.entry("blue", new String[]{"Bluetooth والملحقات", "Bluetooth and accessories", "Bluetooth et accessoires", "Bluetooth e accessori", "Bluetooth y accesorios"}),
            Map.entry("picture", new String[]{"الصورة والشاشة", "Picture and display", "Image et écran", "Immagine e schermo", "Imagen y pantalla"}),
            Map.entry("voice", new String[]{"إعدادات الصوت", "Sound settings", "Réglages du son", "Impostazioni audio", "Ajustes de sonido"}),
            Map.entry("away", new String[]{"التطبيقات المخفية", "Hidden apps", "Applis masquées", "App nascoste", "Apps ocultas"}),
            Map.entry("dream", new String[]{"شاشة التوقف", "Screensaver", "Écran de veille", "Salvaschermo", "Salvapantallas"}),
            Map.entry("disk", new String[]{"المساحة", "Storage", "Stockage", "Memoria", "Almacenamiento"}),
            Map.entry("space", new String[]{"متاح %1$s ج.ب", "%1$s GB free", "%1$s Go libres", "%1$s GB liberi", "%1$s GB libres"}),
            Map.entry("is-first", new String[]{"تعمل الآن", "On", "Activé", "Attiva", "Activa"}),
            Map.entry("move", new String[]{"نقل", "Move it", "Le déplacer", "Spostala", "Moverla"}),
            Map.entry("front", new String[]{"وضع في البداية", "Put it first", "La mettre en premier", "Mettila per prima", "Ponerla primero"}),
            Map.entry("hide", new String[]{"إخفاء", "Hide it here", "La masquer ici", "Nascondila qui", "Ocultarla aquí"}),
            Map.entry("show", new String[]{"إظهار", "Show it again", "L'afficher de nouveau", "Mostrala di nuovo", "Mostrarla de nuevo"}),
            Map.entry("info", new String[]{"معلومات التطبيق", "App info", "Infos de l'appli", "Info sull'app", "Información de la app"}),
            Map.entry("remove", new String[]{"حذف التطبيق", "Uninstall it", "La désinstaller", "Disinstallala", "Desinstalarla"}),
            Map.entry("moving", new String[]{"حركه يمينا ويسارا، ثم اضغط OK", "Move it left and right, then press OK", "Déplacez-la à gauche ou à droite, puis OK", "Spostala a sinistra e a destra, poi premi OK", "Muévela a izquierda y derecha y pulsa OK"}),
            Map.entry("later", new String[]{"لاحقا", "Later", "Plus tard", "Più tardi", "Más tarde"}),
            Map.entry("first-ask", new String[]{"هل تريد جعل Infinity Home الواجهة الأساسية؟", "Make Infinity Home the home screen?", "Faire d'Infinity Home l'écran d'accueil ?", "Usare Infinity Home come schermata iniziale?", "¿Usar Infinity Home como pantalla de inicio?"}),
            Map.entry("hand-need", new String[]{"لإيقاف التلفاز من هنا، فعل Infinity Studio في صفحة إمكانية الوصول", "To turn the TV off from here, turn on Infinity Studio under Accessibility", "Pour éteindre la télé d'ici, activez Infinity Studio dans Accessibilité", "Per spegnere la TV da qui, attiva Infinity Studio in Accessibilità", "Para apagar la tele desde aquí, activa Infinity Studio en Accesibilidad"}),
            Map.entry("library", new String[]{"مكتبتك", "Your library", "Votre bibliothèque", "La tua libreria", "Tu biblioteca"}),
            Map.entry("missing", new String[]{"تطبيق Infinity Studio غير مثبت على التلفاز", "Infinity Studio is not installed on this TV", "Infinity Studio n'est pas installé sur cette télé", "Infinity Studio non è installato su questa TV", "Infinity Studio no está instalado en esta tele"}),
            Map.entry("refused", new String[]{"تعذر فتح هذا التطبيق", "This app did not open", "Cette appli ne s'est pas ouverte", "Questa app non si è aperta", "Esta app no se abrió"}));

    static String of(String key, String tongue, Object... with) {
        int n = 0;
        for (int i = 0; i < TONGUES.length; i++) if (TONGUES[i].equals(tongue)) n = i;
        String s = ALL.get(key)[n];
        return with.length == 0 ? s : String.format(java.util.Locale.ROOT, s, with);
    }

    private Words() {
    }
}
