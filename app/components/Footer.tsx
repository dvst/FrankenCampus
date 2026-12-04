import Localized from "./Localized";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <p>
        <Localized>{(t) => t("footer.fictional")}</Localized>
      </p>
    </footer>
  );
}
