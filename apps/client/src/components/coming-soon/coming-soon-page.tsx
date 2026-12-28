import Image from "next/image";
import { phoneHref, whatsappHref } from "@/lib/site";
import styles from "./coming-soon.module.css";
import { FacebookIcon, InstagramIcon, PhoneIcon, Sprig, WhatsAppIcon } from "./icons";

const WHATSAPP_MESSAGE =
  "Bonjour Boura, je souhaite commander un bouquet de fleurs. Pourriez-vous me renseigner sur les compositions disponibles ?";

type Props = { phone: string; instagram: string; facebook: string };

export function ComingSoonPage({ phone, instagram, facebook }: Props) {
  return (
    <div className={styles.page}>
      {/* Une seule des deux photos est téléchargée, selon l'orientation */}
      <picture className={styles.photo}>
        <source
          media="(orientation: landscape)"
          srcSet="/images/coming-soon-paysage.webp"
          width={1758}
          height={986}
        />
        <img
          src="/images/coming-soon-portrait.webp"
          alt="Pivoines, roses crème, renoncules et feuillages d’eucalyptus posés dans les angles d’un papier de création ivoire"
          width={986}
          height={1758}
          fetchPriority="high"
        />
      </picture>

      <Image
        className={styles.logo}
        src="/images/logo-boura.webp"
        alt="Boura"
        width={400}
        height={218}
        sizes="(orientation: landscape) 260px, (min-width: 600px) 176px, 132px"
        loading="eager"
      />

      <main className={styles.content}>
        <p className={styles.eyebrow}>Fleuriste à Djerba</p>
        <h1 className={styles.title}>
          <span>Bientôt</span>{" "}
          <span>
            en <em>fleurs.</em>
          </span>
        </h1>
        <Sprig className={styles.sprig} />
        <p className={styles.lead}>Notre boutique en ligne se prépare à éclore.</p>
        <p className={styles.note}>
          En attendant, nous continuons de composer vos bouquets avec amour dans notre atelier à
          Djerba.
        </p>
        <div className={styles.actions}>
          <a className={styles.button} href={whatsappHref(WHATSAPP_MESSAGE, phone)}>
            <WhatsAppIcon />
            Commander sur WhatsApp
          </a>
          <a className={styles.link} href={phoneHref(phone)} aria-label={`Nous appeler au ${phone}`}>
            <PhoneIcon />
            <span>Nous appeler</span>
          </a>
        </div>
      </main>

      <footer className={styles.footer}>
        <a className={styles.link} href={instagram}>
          <InstagramIcon />
          <span>Instagram</span>
        </a>
        <a className={styles.link} href={facebook}>
          <FacebookIcon />
          <span>Facebook</span>
        </a>
        <p>© {new Date().getFullYear()} Boura Fleuriste</p>
      </footer>
    </div>
  );
}
