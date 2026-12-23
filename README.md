# Bengal Innovates

Website and application form for **Bengal Innovates**, an IIT Kharagpur Platinum Jubilee initiative run by the
Jyoti Chatterjee School of Digital Engineering, Applied AI and ML, in collaboration with the Government of West Bengal.

Live site: https://bengal-innovates.vercel.app

## What's here

- `public/` – the pages: home (`index.html`), application form (`apply.html`) and the team dashboard (`admin.html`), plus styles and logos.
- `src/` – browser code. `i18n.js` holds all text in English, Bangla and Hindi.
- `api/` – serverless functions on Vercel: form submission with email OTP, pitch deck upload, admin sign-in, users, shortlist emails and exports.
- Data (applications, decks, admin users) is kept in a private Vercel Blob store, not in this repository.

Applications close on **31 January 2027** (`api/submit.js` and `src/apply.js`). The form has one track, Track A.

## Run and deploy

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values (or set them in Vercel's project settings).
3. `npm run build` bundles `src/` into `public/assets/`.
4. Deploy with the Vercel CLI (`vercel --prod`) or by connecting this repository to the Vercel project.

The `dev` script expects a local dev server in a `dev/` folder, which is not included here.

## Security

No passwords, keys or applicant data are stored in this repository. Keep all secrets in environment variables.
