/* The card-list mock-up (cards.html): once app.js has built the step list, each step's button also says what the step
   is about (shown while its card is closed) and gets a chevron that turns as the card opens. */
document.querySelectorAll('#timeline .vrow .pick').forEach((b, i) => {
  const title = b.querySelector('b'), words = document.createElement('span');
  words.className = 'words';
  title.replaceWith(words);
  words.append(title);
  words.insertAdjacentHTML('beforeend', `<span class="sub">${STEPS[i].s}</span>`);
  b.insertAdjacentHTML('beforeend', '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
});
