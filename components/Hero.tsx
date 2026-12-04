import Image from "next/image";
import { SOCIAL_HANDLE, SocialIcons } from "./SocialLinks";

export function Hero() {
  return (
    <section className="hero" id="inicio">
      <div className="hero-copy">
        <p className="eyebrow">SLOW DOWN · SIP SOMETHING GOOD</p>
        <h1>
          Un momento
          <br />
          <em>para ti.</em>
        </h1>
        <p className="hero-text">
          Bebidas frías con matcha, hechas para acompañar tus pequeños momentos
          favoritos.
        </p>
        <div className="hero-buttons">
          <a className="button dark" href="#menu">
            Descubrir menú
          </a>
          <a className="under-link" href="#nosotros">
            Conoce Emmori ↗
          </a>
        </div>
        <div className="hero-note">
          <span className="tiny-dot" /> Preparado con intención. Disfrutado sin
          prisa.
        </div>
        <div className="hero-social">
          <span className="hero-social-label">SÍGUENOS</span>
          <SocialIcons />
          <span className="hero-social-handle">{SOCIAL_HANDLE}</span>
        </div>
      </div>
      <div className="hero-art">
        <div className="hero-orbit" />
        <div className="hero-sticker">
          YOUR DAILY
          <br />
          MATCHA
          <br />
          RITUAL ✳
        </div>
        <div className="hero-cup-wrap">
          <Image
            src="/hero-cup.png"
            alt="Classic Matcha Latte de Emmori, servido frío con hielo"
            width={543}
            height={724}
            priority
            className="hero-cup"
          />
        </div>
        <div className="hero-caption">MATCHA LATTE · ICED</div>
      </div>
    </section>
  );
}
