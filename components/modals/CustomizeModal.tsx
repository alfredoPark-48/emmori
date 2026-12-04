"use client";

import Image from "next/image";
import { useState } from "react";
import { money } from "@/lib/format";
import {
  COLD_FOAM_PRICE,
  DEFAULT_OPTIONS,
  MILKS,
  optionsSurcharge,
  type MilkId,
} from "@/lib/options";
import { productById } from "@/lib/products";
import { useStore } from "@/store/useStore";

export function CustomizeModal({ productId }: { productId: string }) {
  const addToCart = useStore((s) => s.addToCart);
  const product = productById(productId);

  const [milk, setMilk] = useState<MilkId>(DEFAULT_OPTIONS.milk);
  const [coldFoam, setColdFoam] = useState(DEFAULT_OPTIONS.coldFoam);
  const [ice, setIce] = useState(DEFAULT_OPTIONS.ice);

  if (!product) return null;

  const options = { milk, coldFoam, ice };
  const extra = optionsSurcharge(options);
  const total = product.price + extra;

  return (
    <>
      <p className="eyebrow">PERSONALIZA TU BEBIDA</p>
      <h2>{product.name}</h2>
      <p>{product.desc}</p>

      <div className="customize-preview">
        <Image
          src={product.image}
          alt=""
          width={96}
          height={128}
          className="customize-photo"
        />
        <div>
          <span className="price">{money(product.price)}</span>
          <small>Precio base</small>
        </div>
      </div>

      <fieldset className="option-group">
        <legend>Tipo de leche</legend>
        <div className="option-list">
          {MILKS.map((item) => (
            <label
              key={item.id}
              className={`option${milk === item.id ? " selected" : ""}`}
            >
              <input
                type="radio"
                name="milk"
                value={item.id}
                checked={milk === item.id}
                onChange={() => setMilk(item.id)}
              />
              <span>{item.label}</span>
              {item.surcharge > 0 && (
                <b className="option-extra">+{money(item.surcharge)}</b>
              )}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="option-group">
        <legend>Extras</legend>
        <label className={`option wide${coldFoam ? " selected" : ""}`}>
          <input
            type="checkbox"
            checked={coldFoam}
            onChange={(e) => setColdFoam(e.target.checked)}
          />
          <span>Cold foam</span>
          <b className="option-extra">+{money(COLD_FOAM_PRICE)}</b>
        </label>
      </fieldset>

      <fieldset className="option-group">
        <legend>Hielo</legend>
        <div className="option-list">
          {[
            { value: true, label: "Con hielo" },
            { value: false, label: "Sin hielo" },
          ].map((choice) => (
            <label
              key={String(choice.value)}
              className={`option${ice === choice.value ? " selected" : ""}`}
            >
              <input
                type="radio"
                name="ice"
                checked={ice === choice.value}
                onChange={() => setIce(choice.value)}
              />
              <span>{choice.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="notice customize-total">
        <span>
          Base {money(product.price)}
          {extra > 0 ? ` + extras ${money(extra)}` : ""}
        </span>
        <b>{money(total)}</b>
      </div>

      <button
        className="button dark full"
        onClick={() => addToCart(product.id, options)}
      >
        Agregar a mi bolsa · {money(total)}
      </button>
    </>
  );
}
