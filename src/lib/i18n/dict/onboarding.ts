const en = {
  title: 'Welcome to K1 Portal',
  subtitle:
    "There's no identity in this browser yet. Your identity is a cryptographic key — it's how kiosks recognize you, and it never leaves this browser.",
}

const es: typeof en = {
  title: 'Bienvenido a K1 Portal',
  subtitle:
    'Todavía no hay una identidad en este navegador. Tu identidad es una llave criptográfica — así es como los kioscos te reconocen, y nunca sale de este navegador.',
}

const onboarding = { en, es } as const
export default onboarding
