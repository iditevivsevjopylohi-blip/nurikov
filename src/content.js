// ─────────────────────────────────────────────────────────────────────────────
//  ALL THE TEXT ON THE SITE LIVES HERE.
//  Edit this file to fill in your folders. You never need to touch the code.
//
//  • Leave text as '' or a list as [] and that part is simply not shown.
//    If a whole folder is empty it says "Nothing here yet."
//  • To preview how filled-in folders look, open the site with ?demo at the end
//    of the address (e.g. http://localhost:5173/?demo). That uses the `demo`
//    object at the bottom, which is fake example text and never shown otherwise.
// ─────────────────────────────────────────────────────────────────────────────

export const content = {
  links: {
    title: 'Links',
    // One object per link:
    //   { icon: 'instagram', name: 'Instagram', handle: '@yourname', url: 'https://instagram.com/yourname' }
    // icon can be: instagram, x, telegram, tiktok, youtube, email, website, link
    items: [],
  },

  about: {
    title: 'About me',
    bio: '',
    // avatar: an image file you put in the /public folder, e.g. 'avatar.jpg'
    //   ''   → shows an empty round slot
    //   null → no avatar at all
    avatar: null,
    // facts: [{ label: 'Based in', value: '…' }, …]
    facts: [],
  },

  dni: {
    title: 'DNI',
    subtitle: 'Do not interact',
    intro: '',
    // items: ['…', '…']
    items: [],
  },

  commissions: {
    title: 'Commissions',
    status: '',            // 'open', 'closed', or '' to hide the badge
    // prices: [{ type: 'Sketch', description: '…', price: '$20' }, …]
    prices: [],
    // terms: ['…', '…']
    terms: [],
    contact: {
      email: '',           // shown as text so bots can't easily scrape a mailto link
      formUrl: '',         // e.g. a Google Forms or Formspree link
      formLabel: 'Open the request form',
      note: '',
    },
  },
};

// Example content for previews only (?demo). Clearly fake on purpose.
export const demo = {
  links: {
    title: 'Links',
    items: [
      { icon: 'instagram', name: 'Instagram', handle: '@example', url: '#' },
      { icon: 'x', name: 'Twitter / X', handle: '@example', url: '#' },
      { icon: 'telegram', name: 'Telegram', handle: '@example', url: '#' },
      { icon: 'website', name: 'Portfolio', handle: 'example.com', url: '#' },
    ],
  },
  about: {
    title: 'About me',
    bio: 'Example bio. A couple of sentences about who you are, what you make, and what you like to draw. Replace this in src/content.js.',
    avatar: '',
    facts: [
      { label: 'Example', value: 'Placeholder fact' },
      { label: 'Example', value: 'Another placeholder' },
      { label: 'Example', value: 'One more' },
    ],
  },
  dni: {
    title: 'DNI',
    subtitle: 'Do not interact',
    intro: 'Example intro line explaining the list below.',
    items: ['Example item one', 'Example item two', 'Example item three, a little longer so it wraps onto a second line on small screens'],
  },
  commissions: {
    title: 'Commissions',
    status: 'open',
    prices: [
      { type: 'Example A', description: 'Short description of this type', price: '$00' },
      { type: 'Example B', description: 'Short description of this type', price: '$00' },
      { type: 'Example C', description: 'Short description of this type', price: '$00' },
    ],
    terms: ['Example term one', 'Example term two', 'Example term three'],
    contact: { email: 'name@example.com', formUrl: '#', formLabel: 'Open the request form', note: 'Example note about reply times.' },
  },
};
