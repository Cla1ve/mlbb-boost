// The "back to the list" link ([data-back]) on hero, item, skin, patch and news pages.
// When the visitor came from that list, the link returns to it through the browser history, so the list
// comes back with its filters and scroll position. Same-page history entries (a tab or an anchor the visitor
// opened on this page) are stepped over: the link keeps going back until the page itself is left.
// If nothing is left to go back to (the page was opened in a new tab), it simply opens the list.
// Inline and guarded, so a page with several such links binds it once.
export const BACK_SCRIPT = `<script>(function(){if(window.bmBack)return;window.bmBack=1;var going=0,timer,target;function stop(){going=0;clearTimeout(timer)}function open(){if(going){going=0;location.href=target}}function step(){clearTimeout(timer);timer=setTimeout(open,1500);history.back()}addEventListener('pagehide',stop);addEventListener('pageshow',stop);addEventListener('popstate',function(){if(going)step()});document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-back]');if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;try{var r=new URL(document.referrer),t=new URL(a.href,location.href);if(r.origin===location.origin&&r.pathname===t.pathname&&history.length>1){e.preventDefault();target=a.href;going=1;step()}}catch(x){}})})();</script>`;
