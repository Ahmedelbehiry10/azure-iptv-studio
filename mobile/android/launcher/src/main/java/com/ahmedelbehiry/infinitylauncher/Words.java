package com.ahmedelbehiry.infinitylauncher;

import java.util.Map;

/** The few words of the first screen, in the five languages of the app. */
final class Words {
    private static final String[] TONGUES = {"ar", "en", "fr", "it", "es"};
    private static final Map<String, String[]> ALL = Map.ofEntries(
            Map.entry("go", new String[]{"كمّل", "Continue", "Continuer", "Continua", "Continuar"}),
            Map.entry("open", new String[]{"افتح", "Open", "Ouvrir", "Apri", "Abrir"}),
            Map.entry("begin", new String[]{"افتح Infinity Studio", "Open Infinity Studio", "Ouvrir Infinity Studio", "Apri Infinity Studio", "Abrir Infinity Studio"}),
            Map.entry("stopped", new String[]{"وقفت عند الدقيقة %1$s، باقي %2$s دقيقة", "Stopped at minute %1$s, %2$s minutes left", "Arrêté à la minute %1$s, il reste %2$s minutes", "Fermo al minuto %1$s, mancano %2$s minuti", "Parado en el minuto %1$s, quedan %2$s minutos"}),
            Map.entry("episode", new String[]{"الموسم %1$s، الحلقة %2$s", "Season %1$s, episode %2$s", "Saison %1$s, épisode %2$s", "Stagione %1$s, episodio %2$s", "Temporada %1$s, episodio %2$s"}),
            Map.entry("inputs", new String[]{"المداخل", "Inputs", "Entrées", "Ingressi", "Entradas"}),
            Map.entry("all", new String[]{"كل التطبيقات", "All apps", "Toutes les applis", "Tutte le app", "Todas las apps"}),
            Map.entry("find", new String[]{"دوّر", "Search", "Rechercher", "Cerca", "Buscar"}),
            Map.entry("net", new String[]{"الشبكة", "Network", "Réseau", "Rete", "Red"}),
            Map.entry("set", new String[]{"الإعدادات", "Settings", "Réglages", "Impostazioni", "Ajustes"}),
            Map.entry("first", new String[]{"خلّيها الشاشة الأساسية", "Make this the home screen", "En faire l'écran d'accueil", "Usa come schermata iniziale", "Usar como pantalla de inicio"}),
            Map.entry("first-said", new String[]{"اختار Infinity Home من القايمة", "Choose Infinity Home in the list", "Choisissez Infinity Home dans la liste", "Scegli Infinity Home nell'elenco", "Elige Infinity Home en la lista"}),
            Map.entry("hand-said", new String[]{"شغّل Infinity Studio في صفحة الوصول، وزرار الهوم هيفتح هنا", "Turn on Infinity Studio under Accessibility, and the Home button opens here", "Activez Infinity Studio dans Accessibilité, et le bouton Accueil ouvrira cet écran", "Attiva Infinity Studio in Accessibilità e il tasto Home aprirà questa schermata", "Activa Infinity Studio en Accesibilidad y el botón Inicio abrirá esta pantalla"}),
            Map.entry("tv", new String[]{"إعدادات التليفزيون", "TV settings", "Réglages de la télé", "Impostazioni TV", "Ajustes de la tele"}),
            Map.entry("missing", new String[]{"Infinity Studio مش متسطب على التليفزيون", "Infinity Studio is not installed on this TV", "Infinity Studio n'est pas installé sur cette télé", "Infinity Studio non è installato su questa TV", "Infinity Studio no está instalado en esta tele"}),
            Map.entry("refused", new String[]{"التطبيق ده ما فتحش", "This app did not open", "Cette appli ne s'est pas ouverte", "Questa app non si è aperta", "Esta app no se abrió"}));

    static String of(String key, String tongue, Object... with) {
        int n = 0;
        for (int i = 0; i < TONGUES.length; i++) if (TONGUES[i].equals(tongue)) n = i;
        String s = ALL.get(key)[n];
        return with.length == 0 ? s : String.format(java.util.Locale.ROOT, s, with);
    }

    private Words() {
    }
}
