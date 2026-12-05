// Renders the advertised program from the same data the assistant and the bridge read.
import { Offers } from "./offers.js";

const offer = Offers.get("titp");
const money = (m) => `${m.amount.toLocaleString("en-US")} ${m.currency}`;
document.querySelector("#offer-title").textContent = `${offer.name_vi} · ${offer.name}`;
const facts = document.querySelector("#offer-facts");
for (const [label, value] of [
  ["Contract length", `${offer.months} months`],
  ["Total a worker pays", money(offer.advertised_total)],
  ["Deposit", offer.deposit_line],
  ["Passport", offer.passport_line],
  ["Wage from", `${money(offer.monthly_wage_from)} per month`],
]) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value;
  facts.append(dt, dd);
}
