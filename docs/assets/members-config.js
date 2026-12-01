// Eigenes Supabase-Projekt für den DSC-Mitgliederbereich (NICHT das HRD-Dashboard-Projekt:
// dort liegen Mitarbeiter-Logins und CRM-Daten, zahlende Kund:innen gehören nicht dazu).
// Beide Werte sind öffentlich – der Schutz der Inhalte passiert über Row Level Security.
// Solange hier Platzhalter stehen, läuft der Mitgliederbereich im Vorschau-Modus.
window.DSC_MEMBERS = {
  supabaseUrl: 'YOUR_SUPABASE_URL',
  supabaseAnonKey: 'YOUR_SUPABASE_ANON_KEY'
};
