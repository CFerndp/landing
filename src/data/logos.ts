/**
 * Logos of the places in the CV, keyed by experience / education id. Files live in
 * public/logos/. Logos are trademarks of their owners and are used only to identify
 * where Cristian worked or studied. Entries without a logo get a monogram.
 */

export interface Logo {
    src: string;
    /** Where the file came from and under what terms. */
    source: string;
    license: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const logos: Record<string, Logo> = {
    goodhabitz: { src: "/logos/goodhabitz.svg", source: "https://goodhabitz.com/ (site header)", license: "Trademark of GoodHabitz" },
    hays: { src: "/logos/hays.svg", source: commons("Hays_plc_logo.svg"), license: "Public domain (Wikimedia Commons)" },
    comillas: { src: "/logos/comillas.webp", source: commons("Universidad_Pontificia_Comillas_logo_(sin_escudo).png"), license: "Public domain (Wikimedia Commons)" },
    "alira-health": { src: "/logos/alira-health.webp", source: "https://alirahealth.com/wp-content/uploads/AliraHealth-logo.png", license: "Trademark of Alira Health" },
    altovita: { src: "/logos/altovita.svg", source: "https://www.altovita.com/hubfs/altovita-logo-dark.svg", license: "Trademark of AltoVita" },
    ekonoke: { src: "/logos/ekonoke.svg", source: "https://www.ekonoke.com/wp-content/uploads/2023/10/logo-header.svg", license: "Trademark of Ekonoke" },
    taxdown: { src: "/logos/taxdown.svg", source: "https://taxdown.es/ (site header)", license: "Trademark of TaxDown" },
    "axel-springer": { src: "/logos/axel-springer.svg", source: commons("Logo_Axel_Springer_SE.svg"), license: "Public domain (Wikimedia Commons)" },
    verisure: { src: "/logos/verisure.svg", source: commons("Verisure_logo.svg"), license: "Public domain (Wikimedia Commons)" },
    partec: { src: "/logos/partec.webp", source: "https://partec.es/images/tiendas/parttec-logo-en-fondo.jpg", license: "Trademark of Partec Solutions" },
    delonia: { src: "/logos/delonia.webp", source: "https://www.delonia.com/wp-content/uploads/2022/10/LOGO_DELONIA_NEGRO.png", license: "Trademark of Delonia Software" },
    "uam-bachelor": { src: "/logos/uam.svg", source: commons("MarcaUAM_AhorizontalColor_imp.svg"), license: "Public domain (Wikimedia Commons)" },
    "uam-master": { src: "/logos/uam.svg", source: commons("MarcaUAM_AhorizontalColor_imp.svg"), license: "Public domain (Wikimedia Commons)" },
};

/** Initials for entries without a logo ("Freelance Work" → "FW"). */
export const monogram = (name: string) =>
    name
        .split(/\s+/)
        .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w))
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("");
