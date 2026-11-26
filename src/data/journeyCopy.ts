import type { ChapterId } from "./journey";

/**
 * Words of The Route, in English and Spanish. The film's facts (roles, companies, dates,
 * highlights) come from experience.ts and education.ts; this file holds the story told
 * around them. Stories are adapted from the CV and LinkedIn: no invented figures.
 */

export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export interface ChapterCopy {
    title: string;
    /** One big line placed over the scene when the camera lands. */
    beat: string;
    /** Two or three sentences in the chapter card. */
    lede: string;
}

export interface EntryCopy {
    /** One line shown when the entry's moment comes and at the top of its panel. */
    headline: string;
    /** A short paragraph for the milestone panel. */
    story: string;
    /** Translated role or degree; English uses the CV data as is. */
    role?: string;
    /** Translated highlights, same order as the CV data; English uses the CV data as is. */
    points?: string[];
    /** Ongoing entries travel with the climber as a companion light with this short label. */
    companion?: string;
}

export interface FilmCopy {
    ui: {
        pageTitle: string;
        description: string;
        role: string;
        location: string;
        readAsText: string;
        downloadCv: string;
        blog: string;
        soundOn: string;
        soundOff: string;
        startHeadlamp: string;
        back: string;
        next: string;
        chapters: string;
        site: string;
        altimeter: string;
        close: string;
        ongoing: string;
        since: string;
        stillOnTheRope: string;
        summitRegister: string;
        cvPdf: string;
        dragSun: string;
        holdToClimb: string;
        onTop: string;
        climbHelp: string;
        climbProgress: string;
        /** `{n}`, `{total}` and `{title}` are replaced. */
        announceChapter: string;
        nightOn: string;
        nightOff: string;
        skipHint: string;
        /** Label of the link to the other language. */
        otherLanguage: string;
        /** Short prompt next to the "Read as text" button for visitors who want less interaction. */
        plainHint: string;
        /** Label over the higher peak beyond the summit; links to email. */
        nextSummit: string;
        /** Short labels for narrow screens. */
        readAsTextShort: string;
        otherLanguageShort: string;
        /** Toast when a companion joins; `{name}` is its label. */
        joins: string;
        /** Replaces "Present" in dates. */
        present: string;
        /** Where the film takes place, next to the altimeter; the wall and the summit name their peak. */
        place: string;
        placeWall: string;
        placeSummit: string;
        /** Accessible name of the place link (`{place}` is replaced), and where each place links to. */
        placeAbout: string;
        placeUrl: string;
        placeSummitUrl: string;
    };
    chapters: Record<ChapterId, ChapterCopy>;
    entries: Record<string, EntryCopy>;
}

export const journeyCopy: Record<Locale, FilmCopy> = {
    en: {
        ui: {
            pageTitle: "Cristian Fernandez — Staff Engineer",
            description: "The Route: the career of Cristian Fernandez, Staff Engineer and Tech Lead in Madrid, told as a climb through the Sierra de Guadarrama.",
            role: "Staff Engineer & Tech Lead",
            location: "Madrid, Spain",
            readAsText: "Read as text",
            downloadCv: "Download CV",
            blog: "Blog",
            soundOn: "Sound on",
            soundOff: "Sound off",
            startHeadlamp: "Turn on headlamp",
            back: "Back",
            next: "Next",
            chapters: "Chapters",
            site: "Site",
            altimeter: "Altimeter",
            close: "Close",
            ongoing: "ongoing",
            since: "since",
            stillOnTheRope: "Still on the rope",
            summitRegister: "Sign the summit register",
            cvPdf: "CV (PDF)",
            dragSun: "Drag the sun to walk the years",
            holdToClimb: "Hold to climb",
            onTop: "On top",
            climbHelp: "Press and hold, or hold Space or Enter. Let go to rest.",
            climbProgress: "Climb progress",
            announceChapter: "Chapter {n} of {total}: {title}",
            nightOn: "Night mode on. Press Escape to bring the light back.",
            nightOff: "Night mode off.",
            skipHint: "Click or press any key to skip",
            otherLanguage: "Español",
            plainHint: "Prefer plain text?",
            present: "Present",
            joins: "{name} joins the climb",
            readAsTextShort: "Text",
            nextSummit: "Next summit? Let's talk",
            otherLanguageShort: "ES",
            place: "La Pedriza, Sierra de Guadarrama",
            placeWall: "El Yelmo, La Pedriza",
            placeSummit: "Peñalara, Sierra de Guadarrama",
            placeAbout: "{place} on Wikipedia (opens in a new tab)",
            placeUrl: "https://en.wikipedia.org/wiki/La_Pedriza",
            placeSummitUrl: "https://en.wikipedia.org/wiki/Pe%C3%B1alara",
        },
        chapters: {
            camp: {
                title: "Night camp",
                beat: "Every route starts in the dark.",
                lede: "Fourteen years building software, from microcontrollers to teams of engineers. Turn on the headlamp and read the map.",
            },
            valley: {
                title: "The valley",
                beat: "From microcontrollers to leading my first team.",
                lede: "Computer Science at UAM, a master's on brain–computer interfaces, and my first jobs: C on Atmel chips, Android apps and, soon after, a team to lead. This is where I learned the craft.",
            },
            trail: {
                title: "The trail",
                beat: "Mobile, web and a CTO seat, one camp at a time.",
                lede: "Five years of switchbacks: hybrid apps, media frontends, a tax app, a CTO role and B2B travel tools, with freelance work alongside. Drag the sun and each camp lights up in its year.",
            },
            wall: {
                title: "The wall",
                beat: "The hard part: leading teams, and teaching the next ones.",
                lede: "Leading a frontend team in health tech, building with AI, and teaching at university. Hold on and climb: each pitch is one of them.",
            },
            summit: {
                title: "The summit",
                beat: "Staff Engineer at GoodHabitz. Not the last summit.",
                lede: "Today I'm a Staff Engineer at GoodHabitz, with freelance work and teaching still on the rope. From up here the route goes on: there are higher peaks beyond the clouds. Want to plan the next one together? Sign the register.",
            },
        },
        entries: {
            "uam-bachelor": {
                headline: "Where it all started",
                story: "Five years of Computer Science at the Universidad Autónoma de Madrid. My final project used virtual reality to help people with motion disabilities.",
            },
            "uam-master": {
                headline: "Reading the brain to move in VR",
                story: "A research master's in ICT at UAM: machine learning, EEG and EOG signals, and a brain–computer interface that let you move through virtual reality with your eyes.",
            },
            partec: {
                headline: "Code close to the metal",
                story: "My first job: C on Atmel microcontrollers, RFID and Manchester encoding for IoT devices, plus Android apps, Java REST APIs, PHP and Linux servers. Learning how things work from the bottom up.",
            },
            delonia: {
                headline: "My first team",
                story: "I went from developer to team leader: sprint planning, task distribution and being the client's point of contact. I designed web apps in React, Angular and .NET, mobile apps in Xamarin and Ionic, microservices in .NET Core and biometric access control, and brought in TDD and SonarQube.",
            },
            verisure: {
                headline: "Hybrid apps for a security leader",
                story: "Web apps with React, Redux and GraphQL wrapped in native Android modules, so one codebase could live inside the mobile app, with Docker and Jenkins behind it.",
            },
            "axel-springer": {
                headline: "Frontends for a media group",
                story: "React with hooks and context, TypeScript and Next.js for SEO, containerised with Docker and shipped through GitLab CI.",
            },
            freelance: {
                headline: "My own projects, in parallel",
                story: "Since 2019 I've worked with my own clients alongside every job: data streaming and automation with Kafka, the ELK stack and Puppeteer, fast React and TypeScript apps, Ionic mobile apps, and backends in NestJS, FastAPI, Django and Laravel.",
                companion: "Freelance",
            },
            taxdown: {
                headline: "Leading mobile at a tax app",
                story: "I led the mobile team of an app used by thousands of people to manage their taxes: the React Native architecture, coding standards, and API contracts and data sync agreed with the backend team.",
            },
            ekonoke: {
                headline: "Running technology as CTO",
                story: "I restructured the technology department: IT strategy and budget, Scrum with real ceremonies, career paths and mentoring, and a better way of working between engineering and product. I still got my hands dirty with ESP8266 IoT code and custom hardware.",
            },
            altovita: {
                headline: "Travel booking for companies",
                story: "Responsive B2B web apps in React that make corporate travel booking simple, with TypeScript, Redux Toolkit, Cypress and Jest tests, and CI/CD on GitLab and Jenkins.",
            },
            "alira-health": {
                headline: "Tech Lead in health tech",
                story: "I led the frontend team: architecture standards, coordination and technical decisions tied to product goals. We built React Native mobile apps and React and Next.js web apps, brought in TDD to cut production bugs, and I built Django BFF services with Django Ninja while mentoring the team.",
            },
            hays: {
                headline: "Building with AI",
                story: "Fullstack work for client projects powered by AI, and setting up the AI tooling that supports new ways of working.",
            },
            comillas: {
                headline: "Belaying the next climbers",
                story: "Associate Professor at Comillas University (ICAI-ICADE). I teach web development and telematic applications (HTML, CSS, JavaScript, React, Django REST and Spring Boot) and guide students through Scrum and Git.",
                companion: "Teaching",
            },
            goodhabitz: {
                headline: "Today's summit",
                story: "Staff Engineer at GoodHabitz, the online learning company, since October 2026.",
            },
        },
    },
    es: {
        ui: {
            pageTitle: "Cristian Fernandez — Staff Engineer · La ruta",
            description: "La Ruta: la carrera de Cristian Fernandez, Staff Engineer y Tech Lead en Madrid, contada como una ascensión por la Sierra de Guadarrama.",
            role: "Staff Engineer y Tech Lead",
            location: "Madrid, España",
            readAsText: "Leer en texto (inglés)",
            downloadCv: "Descargar CV",
            blog: "Blog",
            soundOn: "Sonido: sí",
            soundOff: "Sonido: no",
            startHeadlamp: "Encender el frontal",
            back: "Atrás",
            next: "Siguiente",
            chapters: "Capítulos",
            site: "Web",
            altimeter: "Altímetro",
            close: "Cerrar",
            ongoing: "en curso",
            since: "desde",
            stillOnTheRope: "Sigo en la cuerda",
            summitRegister: "Firma el buzón de cumbre",
            cvPdf: "CV (PDF, inglés)",
            dragSun: "Arrastra el sol para recorrer los años",
            holdToClimb: "Mantén pulsado para escalar",
            onTop: "Arriba",
            climbHelp: "Mantén pulsado, o mantén Espacio o Intro. Suelta para descansar.",
            climbProgress: "Progreso de la escalada",
            announceChapter: "Capítulo {n} de {total}: {title}",
            nightOn: "Modo noche activado. Pulsa Escape para recuperar la luz.",
            nightOff: "Modo noche desactivado.",
            skipHint: "Haz clic o pulsa una tecla para saltar",
            otherLanguage: "English",
            plainHint: "¿Prefieres texto?",
            present: "Actualidad",
            joins: "{name} se une a la ruta",
            readAsTextShort: "Texto",
            nextSummit: "¿Próxima cumbre? Hablemos",
            otherLanguageShort: "EN",
            place: "La Pedriza, Sierra de Guadarrama",
            placeWall: "El Yelmo, La Pedriza",
            placeSummit: "Peñalara, Sierra de Guadarrama",
            placeAbout: "{place} en Wikipedia (se abre en otra pestaña)",
            placeUrl: "https://es.wikipedia.org/wiki/La_Pedriza",
            placeSummitUrl: "https://es.wikipedia.org/wiki/Pe%C3%B1alara",
        },
        chapters: {
            camp: {
                title: "Campamento nocturno",
                beat: "Toda ruta empieza a oscuras.",
                lede: "Catorce años construyendo software, de los microcontroladores a equipos de ingeniería. Enciende el frontal y lee el mapa.",
            },
            valley: {
                title: "El valle",
                beat: "De los microcontroladores a liderar mi primer equipo.",
                lede: "Informática en la UAM, un máster sobre interfaces cerebro–ordenador y mis primeros trabajos: C en chips Atmel, apps Android y, poco después, un equipo que liderar. Aquí aprendí el oficio.",
            },
            trail: {
                title: "El sendero",
                beat: "Móvil, web y un puesto de CTO, campamento a campamento.",
                lede: "Cinco años de zetas: apps híbridas, frontends para medios, una app de impuestos, un puesto de CTO y herramientas B2B de viajes, con proyectos freelance en paralelo. Arrastra el sol y cada campamento se enciende en su año.",
            },
            wall: {
                title: "La pared",
                beat: "La parte dura: liderar equipos y formar a los siguientes.",
                lede: "Liderar un equipo frontend en salud, construir con IA y dar clase en la universidad. Agárrate y escala: cada largo es uno de ellos.",
            },
            summit: {
                title: "La cumbre",
                beat: "Staff Engineer en GoodHabitz. No es la última cumbre.",
                lede: "Hoy soy Staff Engineer en GoodHabitz, con el freelance y la docencia aún en la cuerda. Desde aquí arriba la ruta sigue: hay cumbres más altas detrás de las nubes. ¿Planeamos juntos la siguiente? Firma el buzón.",
            },
        },
        entries: {
            "uam-bachelor": {
                headline: "Donde empezó todo",
                story: "Cinco años de Ingeniería Informática en la Universidad Autónoma de Madrid. Mi trabajo de fin de grado usaba realidad virtual para ayudar a personas con movilidad reducida.",
                role: "Grado en Ingeniería Informática",
                points: ["Plan de estudios completo de Ingeniería Informática", "TFG: realidad virtual para personas con movilidad reducida"],
            },
            "uam-master": {
                headline: "Leer el cerebro para moverse en VR",
                story: "Un máster de investigación en TIC en la UAM: aprendizaje automático, señales EEG y EOG, y una interfaz cerebro–ordenador para moverse por realidad virtual con los ojos.",
                role: "Máster en Investigación e Innovación en TIC (i2-TIC)",
                points: ["Aprendizaje automático", "Técnicas neurocomputacionales: EEG, EOG", "Interfaz cerebro–máquina para VR basada en EOG", "TFM: aplicación de realidad virtual para BCIs"],
            },
            partec: {
                headline: "Código pegado al metal",
                story: "Mi primer trabajo: C en microcontroladores Atmel, RFID y codificación Manchester para dispositivos IoT, además de apps Android, APIs REST en Java, PHP y servidores Linux. Entender cómo funcionan las cosas desde abajo.",
                role: "Desarrollador fullstack junior",
                points: ["Programación en C de bajo nivel (microprocesadores Atmel), IoT con RFID y código Manchester", "Apps Android, APIs REST en Java, apps web en PHP", "Administración de sistemas Linux y configuración de redes"],
            },
            delonia: {
                headline: "Mi primer equipo",
                story: "Pasé de desarrollador a líder de equipo: planificación de sprints, reparto de tareas y ser el contacto con el cliente. Diseñé apps web en React, Angular y .NET, apps móviles en Xamarin e Ionic, microservicios en .NET Core y control de acceso biométrico, e introduje TDD y SonarQube.",
                role: "Desarrollador fullstack sénior y líder de equipo",
                points: ["Líder de equipo: planificación de sprints, reparto de tareas y contacto con el cliente", "Arquitectura de apps web con React, Angular y .NET; apps móviles con Xamarin e Ionic", "Diseño e implementación de microservicios con .NET Core", "Prácticas de TDD (Karma, Jasmine, Jest) y control de calidad con SonarQube", "Sistemas IoT de control de acceso con .NET y dispositivos biométricos"],
            },
            verisure: {
                headline: "Apps híbridas para un líder en seguridad",
                story: "Apps web con React, Redux y GraphQL envueltas en módulos nativos de Android, para que un mismo código viviera dentro de la app móvil, con Docker y Jenkins detrás.",
                role: "Desarrollador móvil híbrido",
                points: ["Apps web con React (Redux) y GraphQL", "Módulos nativos de Android que envuelven apps web (arquitectura tipo Cordova)"],
            },
            "axel-springer": {
                headline: "Frontends para un grupo de medios",
                story: "React con hooks y context, TypeScript y Next.js para el SEO, en contenedores Docker y desplegado con GitLab CI.",
                role: "Desarrollador frontend sénior",
                points: ["Apps web con React (hooks, context), TypeScript y Next.js para SEO", "Contenedores Docker y GitLab CI"],
            },
            freelance: {
                headline: "Mis propios proyectos, en paralelo",
                story: "Desde 2019 trabajo con mis propios clientes a la vez que cada empleo: streaming de datos y automatización con Kafka, ELK y Puppeteer, apps rápidas en React y TypeScript, apps móviles con Ionic y backends en NestJS, FastAPI, Django y Laravel.",
                role: "Ingeniero de software freelance",
                points: ["Soluciones escalables con Kafka, ELK y Puppeteer para streaming de datos y automatización", "Apps web de alto rendimiento con React y TypeScript", "Apps híbridas con Ionic; backend con NestJS, FastAPI, Django y Laravel"],
                companion: "Freelance",
            },
            taxdown: {
                headline: "Liderando móvil en una app de impuestos",
                story: "Lideré el equipo móvil de una app que usan miles de personas para gestionar sus impuestos: la arquitectura en React Native, los estándares de código y los contratos de API y la sincronización de datos acordados con backend.",
                role: "Responsable de desarrollo móvil",
                points: ["Lideré el equipo móvil de una app de gestión de impuestos con miles de usuarios", "Definí la estrategia de arquitectura móvil y los estándares de código en React Native", "Coordinación con backend para diseñar contratos de API y sincronización de datos"],
            },
            ekonoke: {
                headline: "Al frente de la tecnología como CTO",
                story: "Reestructuré el departamento de tecnología: estrategia y presupuesto de IT, Scrum con ceremonias de verdad, planes de carrera y mentoría, y una mejor forma de trabajar entre ingeniería y producto. Y seguí metiendo las manos en código IoT para ESP8266 y hardware a medida.",
                role: "CTO",
                points: ["Reestructuración completa del departamento de tecnología: estrategia de IT y presupuesto", "Resolución de problemas organizativos entre ingeniería y producto con metodologías ágiles a medida", "Planes de carrera y programas de mentoría para el equipo de ingeniería", "Implantación de Scrum: dailies, planificación de sprints y retrospectivas", "Programación IoT (ESP8266) y resolución de problemas en hardware a medida"],
            },
            altovita: {
                headline: "Viajes de empresa, sin fricción",
                story: "Apps web B2B responsive en React para que reservar viajes de empresa sea sencillo, con TypeScript, Redux Toolkit, tests con Cypress y Jest, y CI/CD en GitLab y Jenkins.",
                role: "Desarrollador frontend sénior",
                points: ["Apps web B2B responsive con React para la reserva de viajes de empresa", "TypeScript, Redux Toolkit, tests E2E con Cypress y unitarios con Jest", "CI/CD con GitLab y Jenkins"],
            },
            "alira-health": {
                headline: "Tech Lead en salud digital",
                story: "Lideré el equipo frontend: estándares de arquitectura, coordinación y decisiones técnicas alineadas con producto. Construimos apps móviles en React Native y web en React y Next.js, introdujimos TDD para reducir errores en producción, y desarrollé servicios BFF en Django con Django Ninja mientras hacía de mentor del equipo.",
                role: "Desarrollador fullstack sénior y Tech Lead frontend",
                points: ["Tech Lead del equipo frontend: estándares de arquitectura, coordinación y decisiones técnicas alineadas con producto", "Desarrollo de apps móviles con React Native y web con React (Vite) y Next.js", "Prácticas de TDD y flujos de testing completos, reduciendo errores en producción", "Backend en Django con arquitectura BFF usando Django Ninja", "Mentoría del equipo en buenas prácticas de React, patrones de TypeScript y herramientas modernas"],
            },
            hays: {
                headline: "Construyendo con IA",
                story: "Desarrollo fullstack para proyectos de cliente apoyados en IA, y puesta en marcha de las herramientas de IA que sostienen nuevas formas de trabajar.",
                role: "Desarrollador fullstack",
                points: ["Soluciones fullstack apoyadas en IA para proyectos de cliente", "Puesta en marcha de herramientas de IA para nuevas formas de trabajar"],
            },
            comillas: {
                headline: "Asegurando a los siguientes",
                story: "Profesor asociado en la Universidad Pontificia Comillas (ICAI-ICADE). Doy desarrollo web y aplicaciones telemáticas (HTML, CSS, JavaScript, React, Django REST y Spring Boot) y acompaño a los alumnos con Scrum y Git.",
                role: "Profesor asociado",
                points: ["Asignatura «Desarrollo de Aplicaciones y Servicios»: HTML, CSS, JS, React, Django REST", "Asignatura «Programación de Aplicaciones Telemáticas»: HTML, CSS, JS, Spring Boot", "Acompaño a los alumnos con Scrum y control de versiones con Git"],
                companion: "Docencia",
            },
            goodhabitz: {
                headline: "La cumbre de hoy",
                story: "Staff Engineer en GoodHabitz, la empresa de formación online, desde octubre de 2026.",
                role: "Staff Engineer",
                points: [],
            },
        },
    },
};

/** Replaces `{key}` placeholders. */
export const fill = (template: string, values: Record<string, string | number>) =>
    template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
