const en = {
  title: 'About K1 Portal',
  buildBadge: (date: string) => `Built ${date}`,
  intro: {
    p1Pre: 'K1 Portal was designed around a simple principle: ',
    p1Strong: 'the owner of a K1 machine should remain in control of that machine.',
    p2: 'Traditional device-management platforms depend on a central server operated by the manufacturer. Machines register with that server, operators create accounts there, and administrative commands pass through infrastructure the manufacturer controls.',
    p3: 'K1 Portal deliberately works differently.',
  },
  section1: {
    heading: 'Control Begins With the Machine',
    p1: 'Trust begins with physical access.',
    p2: 'Someone with authorized access to the locked machine configures it locally and decides how it will be managed remotely: who may administer it, which communication infrastructure it will use, and whether remote management is enabled at all.',
    p3Pre: "When a remote administrator is authorized, the machine stores that administrator's ",
    p3Strong: 'public key',
    p3Post:
      " as trusted. From then on, authority comes from possession of the matching private key—not from a K1 account, password, customer database, or permission granted by K1. That private key is created and stored on the administrator's own device; it is never sent to K1 or to whoever hosts the Portal.",
    p4: "Administrators can only be approved or removed in person, on the machine's own screen. There is no remote way—for the operator, for K1, or for anyone else—to add one.",
    p5Strong: 'K1 has no master key capable of administering deployed machines.',
  },
  section2: {
    heading: 'The Portal Is a Client, Not a Management Server',
    p1Pre: 'K1 Portal is a ',
    p1Strong: 'static web application',
    p1Post:
      ': a set of files your browser downloads when you open the page, like any ordinary website. After that initial load, the Portal sends nothing back to the web server. Everything it does—signing commands, encrypting and decrypting messages—happens in your browser, which communicates only with the Nostr relays you choose.',
    p2: 'There is no Portal backend keeping a database of machine ownership, administrator passwords, machine configurations, transaction histories, or permissions.',
    p3: "K1 hosts a convenient copy of the Portal, but operators can also run a local copy on their own computer, host it on their own server, or use an ordinary static hosting service. And because management is based on open protocols and cryptographic identities rather than a K1 account, another compatible client works just as well.",
    p4Pre: 'Where the Portal is hosted does not determine who controls the machine. ',
    p4Strong: 'The keys do.',
  },
  section3: {
    heading: 'Communication Through Nostr',
    p1Pre: 'The Portal and K1 machines communicate using ',
    p1Strong: 'Nostr',
    p1Post:
      ", an open decentralized messaging protocol. Nostr relays carry messages between them, but operators are not tied to any particular relay: a K1-operated relay, a private relay, publicly available relays, or several at once all work. An operator can use K1's Portal without K1's relay, K1's relay without K1's Portal, or neither.",
    p2: 'Management messages are encrypted and cryptographically signed, and they are short-lived by design—each one asks relays to discard it minutes after delivery. Relays provide transport; they do not decide who is authorized to control the machine.',
    p3: 'The machine also remains locally manageable if Nostr is disabled or every configured relay becomes unavailable.',
  },
  section4: {
    heading: 'Where Your Data Lives',
    p1: "Your machine's records stay on the machine. Configuration, transaction history, and the list of trusted administrators live on the device itself, readable only by its administrators. When the Portal displays them, they travel encrypted through relays and end up only in your browser. Machines process transactions locally and do not report them to K1.",
    p2: 'K1 never receives your Nostr private keys, Bitcoin wallet keys or seed phrases, administrator credentials, machine configuration, or transaction records.',
    p3: 'If you use a K1-operated relay, it necessarily transports your messages and, like any relay, can observe protocol-level metadata—which public keys are communicating, and when—but it cannot read the encrypted content and holds no key that authorizes administrative actions. Operators who prefer not to use K1 infrastructure at all can host the Portal and choose relays entirely on their own.',
  },
  section5: {
    heading: 'Why We Designed It This Way',
    p1: 'K1 machines are built around Bitcoin, where ownership does not depend on permission from an intermediary. We believe the hardware used with Bitcoin should follow the same principle.',
    p2: "Buying a machine should not create a permanent technical dependency on its manufacturer. If K1's website or relay becomes unavailable, an operator changes infrastructure providers, or K1 itself someday ceases to operate, the machine remains under its owner's control.",
    p3: 'K1 provides software and services that make managing your machine easier, without needing to become the authority that controls it.',
  },
  signoff: {
    line1: 'Your keys. Your machine.',
    line2: 'K1 is here when you need us.',
  },
}

const es: typeof en = {
  title: 'Acerca de K1 Portal',
  buildBadge: (date: string) => `Compilado ${date}`,
  intro: {
    p1Pre: 'K1 Portal fue diseñado en torno a un principio simple: ',
    p1Strong: 'el dueño de una máquina K1 debe mantener el control de esa máquina.',
    p2: 'Las plataformas tradicionales de gestión de dispositivos dependen de un servidor central operado por el fabricante. Las máquinas se registran en ese servidor, los operadores crean cuentas ahí, y los comandos administrativos pasan a través de infraestructura que el fabricante controla.',
    p3: 'K1 Portal funciona deliberadamente de otra manera.',
  },
  section1: {
    heading: 'El control empieza con la máquina',
    p1: 'La confianza empieza con el acceso físico.',
    p2: 'Alguien con acceso autorizado a la máquina bloqueada la configura localmente y decide cómo se gestionará de forma remota: quién puede administrarla, qué infraestructura de comunicación usará, y si la gestión remota está habilitada.',
    p3Pre: 'Cuando se autoriza a un administrador remoto, la máquina guarda la ',
    p3Strong: 'llave pública',
    p3Post:
      ' de ese administrador como confiable. A partir de ahí, la autoridad proviene de la posesión de la llave privada correspondiente—no de una cuenta de K1, una contraseña, una base de datos de clientes, o un permiso otorgado por K1. Esa llave privada se crea y se guarda en el propio dispositivo del administrador; nunca se envía a K1 ni a quien aloje el Portal.',
    p4: 'Los administradores solo pueden aprobarse o eliminarse en persona, en la pantalla de la propia máquina. No existe una forma remota—ni para el operador, ni para K1, ni para nadie más—de agregar uno.',
    p5Strong: 'K1 no tiene una llave maestra capaz de administrar máquinas desplegadas.',
  },
  section2: {
    heading: 'El Portal es un cliente, no un servidor de gestión',
    p1Pre: 'K1 Portal es una ',
    p1Strong: 'aplicación web estática',
    p1Post:
      ': un conjunto de archivos que tu navegador descarga al abrir la página, como cualquier sitio web normal. Después de esa carga inicial, el Portal no le envía nada de vuelta al servidor web. Todo lo que hace—firmar comandos, cifrar y descifrar mensajes—ocurre en tu navegador, que se comunica únicamente con los relés de Nostr que tú elijas.',
    p2: 'No hay un backend del Portal que mantenga una base de datos de propiedad de máquinas, contraseñas de administradores, configuraciones de máquinas, historiales de transacciones, o permisos.',
    p3: 'K1 aloja una copia conveniente del Portal, pero los operadores también pueden ejecutar una copia local en su propia computadora, alojarla en su propio servidor, o usar un servicio de alojamiento estático común. Y como la gestión se basa en protocolos abiertos e identidades criptográficas en lugar de una cuenta de K1, otro cliente compatible funciona igual de bien.',
    p4Pre: 'Dónde se aloje el Portal no determina quién controla la máquina. ',
    p4Strong: 'Las llaves sí.',
  },
  section3: {
    heading: 'Comunicación a través de Nostr',
    p1Pre: 'El Portal y las máquinas K1 se comunican usando ',
    p1Strong: 'Nostr',
    p1Post:
      ', un protocolo de mensajería abierto y descentralizado. Los relés de Nostr transportan los mensajes entre ellos, pero los operadores no están atados a ningún relé en particular: un relé operado por K1, un relé privado, relés disponibles públicamente, o varios a la vez—todos funcionan. Un operador puede usar el Portal de K1 sin el relé de K1, el relé de K1 sin el Portal de K1, o ninguno de los dos.',
    p2: 'Los mensajes de gestión están cifrados y firmados criptográficamente, y son de corta duración por diseño—cada uno le pide a los relés que lo descarten minutos después de la entrega. Los relés proveen el transporte; no deciden quién está autorizado para controlar la máquina.',
    p3: 'La máquina también sigue siendo gestionable localmente si Nostr está deshabilitado o si todos los relés configurados dejan de estar disponibles.',
  },
  section4: {
    heading: 'Dónde viven tus datos',
    p1: 'Los registros de tu máquina permanecen en la máquina. La configuración, el historial de transacciones y la lista de administradores de confianza viven en el propio dispositivo, legibles solo por sus administradores. Cuando el Portal los muestra, viajan cifrados a través de los relés y terminan únicamente en tu navegador. Las máquinas procesan las transacciones localmente y no las reportan a K1.',
    p2: 'K1 nunca recibe tus llaves privadas de Nostr, las llaves de tu billetera de Bitcoin o frases semilla, las credenciales de los administradores, la configuración de la máquina, ni los registros de transacciones.',
    p3: 'Si usas un relé operado por K1, este necesariamente transporta tus mensajes y, como cualquier relé, puede observar metadatos a nivel de protocolo—qué llaves públicas se están comunicando, y cuándo—pero no puede leer el contenido cifrado ni tiene ninguna llave que autorice acciones administrativas. Los operadores que prefieran no usar infraestructura de K1 en absoluto pueden alojar el Portal y elegir los relés completamente por su cuenta.',
  },
  section5: {
    heading: 'Por qué lo diseñamos así',
    p1: 'Las máquinas K1 están construidas en torno a Bitcoin, donde la propiedad no depende del permiso de un intermediario. Creemos que el hardware que se usa con Bitcoin debe seguir el mismo principio.',
    p2: 'Comprar una máquina no debería crear una dependencia técnica permanente de su fabricante. Si el sitio web o el relé de K1 dejan de estar disponibles, un operador cambia de proveedor de infraestructura, o K1 mismo algún día deja de operar, la máquina permanece bajo el control de su dueño.',
    p3: 'K1 provee software y servicios que facilitan la gestión de tu máquina, sin necesidad de convertirse en la autoridad que la controla.',
  },
  signoff: {
    line1: 'Tus llaves. Tu máquina.',
    line2: 'K1 está aquí cuando nos necesites.',
  },
}

export default { en, es } as const
