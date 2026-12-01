(function(){
  // Sendet Anfragen direkt an die dsc-lead-intake Edge Function im
  // HRD-Dashboard-Supabase-Projekt (dort landen sie als CRM-Lead unter der
  // Marke "dsc"). Kein API-Key nötig — die Funktion ist bewusst öffentlich
  // und fest auf company_slug "dsc" verdrahtet, siehe deren Quellcode.
  var ENDPOINT = 'https://nbnpeoiqiakwnnkorxim.supabase.co/functions/v1/dsc-lead-intake';

  var form = document.getElementById('kontaktForm');
  if(!form) return;

  var noteEl = document.getElementById('formNote');
  var submitBtn = form.querySelector('button[type="submit"]');

  function showNote(text, isError){
    if(!noteEl) return;
    noteEl.textContent = text;
    noteEl.classList.add('show');
    noteEl.classList.toggle('error', !!isError);
  }

  function splitName(full){
    full = full.trim();
    var idx = full.indexOf(' ');
    if(idx === -1) return { first: full, last: null };
    return { first: full.slice(0, idx), last: full.slice(idx + 1).trim() || null };
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();

    var name = form.name.value.trim();
    var email = form.email.value.trim();
    var phone = form.phone ? form.phone.value.trim() : '';
    var situation = form.situation ? form.situation.value : '';
    var message = form.message ? form.message.value.trim() : '';
    var privacyOk = form.privacy ? form.privacy.checked : true;

    if(!name || !email || !privacyOk) return;

    var parts = splitName(name);
    submitBtn.disabled = true;

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: parts.first,
        last_name: parts.last,
        email: email,
        phone: phone || null,
        situation: situation || null,
        message: message || null
      })
    }).then(function(res){
      return res.json().then(function(data){
        if(!res.ok) throw new Error(data.error || 'request failed');
        return data;
      });
    }).then(function(){
      form.reset();
      showNote('Danke für deine Anfrage. Wir melden uns innerhalb von 24 Stunden vertraulich bei dir.', false);
    }).catch(function(err){
      console.error(err);
      showNote('Etwas ist schiefgelaufen. Bitte versuche es erneut oder schreib uns direkt eine E-Mail.', true);
    }).finally(function(){
      submitBtn.disabled = false;
    });
  });
})();
