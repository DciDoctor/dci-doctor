
'use strict';
function welcome(){
 return `<div class="welcomePane">
  <section class="launchHero" aria-labelledby="launchHeading">
   <div class="launchTitle"><div class="overline">Dci <span>Doctor</span></div>
    <h1 id="launchHeading">Ζωντανές μετρήσεις</h1>
    <p>Τηλεμετρία OBD2</p></div>
   <div class="launchArt" aria-hidden="true"></div>
  </section>
  <div class="stack launchButtons">${connectionButtons()}${act('play','ΕΠΙΔΕΙΞΗ','startSession("",true)','line')}
  <small>Η επίδειξη χρησιμοποιεί εικονικό όχημα.</small></div>
 </div>`;
}

