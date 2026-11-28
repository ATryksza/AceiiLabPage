(function(){
  var navToggle = document.querySelector('.nav-toggle');
  var navMenu = document.getElementById('nav-menu');
  if (navToggle && navMenu){
    function closeMenu(){
      navMenu.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Otwórz menu');
    }

    navToggle.addEventListener('click', function(){
      var isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      navToggle.setAttribute('aria-label', isOpen ? 'Otwórz menu' : 'Zamknij menu');
      navMenu.classList.toggle('is-open', !isOpen);
    });

    navMenu.addEventListener('click', function(e){
      if (e.target.closest('a')) closeMenu();
    });

    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true'){
        closeMenu();
        navToggle.focus();
      }
    });
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function select(id){
    tabs.forEach(function(t){
      var on = t.id === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      var pane = document.getElementById(t.getAttribute('aria-controls'));
      if (pane) pane.hidden = !on;
      var image = document.getElementById('img-' + t.id.slice(2));
      if (image){
        image.classList.toggle('is-active', on);
        image.setAttribute('aria-hidden', on ? 'false' : 'true');
      }
    });
  }
  tabs.forEach(function(t){
    t.addEventListener('click', function(){ select(t.id); });
    t.addEventListener('keydown', function(e){
      var i = tabs.indexOf(t);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft'){
        e.preventDefault();
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        n.focus(); select(n.id);
      }
    });
  });

  var videoTrack = document.getElementById('training-video-track');
  if (videoTrack){
    var previousVideoButton = document.getElementById('training-video-prev');
    var nextVideoButton = document.getElementById('training-video-next');
    var videoSlides = Array.prototype.slice.call(videoTrack.querySelectorAll('.video-slide'));

    function updateVideoCarouselButtons(){
      var maxScroll = videoTrack.scrollWidth - videoTrack.clientWidth;
      previousVideoButton.disabled = videoTrack.scrollLeft <= 1;
      nextVideoButton.disabled = videoTrack.scrollLeft >= maxScroll - 1;
    }

    function scrollVideoCarousel(direction){
      var slideWidth = videoSlides[0].getBoundingClientRect().width;
      var gap = parseFloat(getComputedStyle(videoTrack).gap) || 0;
      videoTrack.scrollBy({left: direction * (slideWidth + gap), behavior: 'smooth'});
    }

    previousVideoButton.addEventListener('click', function(){ scrollVideoCarousel(-1); });
    nextVideoButton.addEventListener('click', function(){ scrollVideoCarousel(1); });
    videoTrack.addEventListener('scroll', updateVideoCarouselButtons, {passive: true});
    window.addEventListener('resize', updateVideoCarouselButtons);
    updateVideoCarouselButtons();
  }

  var contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const name = document.getElementById('f-imie').value.trim();
    const phone = document.getElementById('f-tel').value.trim();
    const message = document.getElementById('f-wiadomosc').value.trim();
    const status = document.getElementById('form-status');

    status.textContent = "Wysyłanie...";
    status.hidden = false;
    status.scrollIntoView({block:'nearest'});

    try {
       const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, message })
        });

        if (response.ok) {
            status.textContent = "Wiadomość została wysłana!";
            contactForm.reset();
        } else {
            status.textContent = `Błąd podczas wysyłania (HTTP ${response.status}). Spróbuj ponownie.`;
        }
    } catch (error) {
        status.textContent = "Nie udało się połączyć. Sprawdź połączenie z internetem i spróbuj ponownie.";
      }
    });
  }
})();
