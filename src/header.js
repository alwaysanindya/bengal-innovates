// Top strip on the public pages: IIT Kharagpur logo, West Bengal emblem, then the names. Edit it here only.
if (!document.body.classList.contains('adm')) {
  const strip = document.createElement('div');
  strip.className = 'ident';
  strip.innerHTML = '<div class="wrap">'
    + '<img src="/assets/iitkgp-logo.png" alt="Indian Institute of Technology Kharagpur logo" width="106" height="112">'
    + '<img src="/assets/wb-emblem.png" alt="Emblem of the Government of West Bengal" width="50" height="78">'
    + '<div class="names"><b data-i18n="inst.iit">Indian Institute of Technology Kharagpur</b>'
    + '<span class="school" data-i18n="inst.school">Jyoti Chatterjee School of Digital Engineering, Applied AI and ML</span>'
    + '<span data-i18n="inst.gov">In collaboration with the Government of West Bengal</span></div></div>';
  document.body.prepend(strip);
}
