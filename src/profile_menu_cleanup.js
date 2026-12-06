/* RoadToYourGoal: remove duplicate Profile entry from the More menu.
   The Profile action in the account menu remains unchanged. */
(function () {
  'use strict';
  function removeDuplicateProfile() {
    var moreMenu = document.querySelector('.rtyg-more');
    if (!moreMenu) return;
    var profileButton = moreMenu.querySelector('[data-go="profile"]');
    if (profileButton) profileButton.remove();
  }
  document.addEventListener('DOMContentLoaded', function () {
    removeDuplicateProfile();
    window.setTimeout(removeDuplicateProfile, 250);
  });
  document.addEventListener('click', function (event) {
    if (event.target.closest('.rtyg-nav [data-page="more"]')) {
      removeDuplicateProfile();
    }
  }, true);
})();
