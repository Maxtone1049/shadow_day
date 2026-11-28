import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { BUSINESS } from "@/lib/business";

export const metadata = pageMeta({
  title: "About Shadowday and our business details",
  description: "Who runs Shadowday, our registered company details, and how to contact us or our Data Protection Officer.",
  path: "/about",
});

export default function About() {
  return (
    <div className="container section stack narrow">
      <h1>About Shadowday</h1> 
      <p>At Shadowday, we are pioneering a new era of career discovery, committed to helping students across Nigeria make informed decisions about their future. Our platform connects young minds with professionals in their dream fields, offering immersive, real-world experiences that bring classroom learning to life. Founded on the belief that the best career advice comes from seeing, doing, and experiencing, we are dedicated to empowering the next generation of leaders, innovators, and changemakers. By bridging the gap between education and industry, Shadowday is not just connecting interns to jobs—we are shaping Nigeria&apos;s future workforce.</p>
      <section aria-labelledby="details">
        <h2 id="details">Business details</h2>
        <div className="table-wrap">
          <table>
            <tbody>
              <tr><th scope="row">Registered name</th><td>{BUSINESS.legalName}</td></tr>
              <tr><th scope="row">Trading name</th><td>{BUSINESS.tradingName}</td></tr>
              <tr><th scope="row">CAC registration (RC) number</th><td>{BUSINESS.cacNumber}</td></tr>
              <tr><th scope="row">Registered address</th><td>{BUSINESS.registeredAddress}</td></tr>
              <tr><th scope="row">Customer support</th><td><a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> · {BUSINESS.phone}</td></tr>
              <tr><th scope="row">24/7 safety line</th><td>{BUSINESS.safetyPhone}</td></tr>
              <tr><th scope="row">Data Protection Officer</th><td>{BUSINESS.dpoName}, <a href={`mailto:${BUSINESS.dpoEmail}`}>{BUSINESS.dpoEmail}</a></td></tr>
              <tr><th scope="row">Data protection registration</th><td>{BUSINESS.ndpcRegistration}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <p><Link href="/contact">Contact us</Link> · <Link href="/legal/privacy">Privacy Policy</Link></p>
    </div>
  );
}
