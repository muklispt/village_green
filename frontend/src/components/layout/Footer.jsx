import { Link } from "react-router-dom";
import { Leaf, MapPin, Phone, Mail, Globe, Share2, MessageSquare } from "lucide-react";
import "./Footer.css";

/**
 * Green Village Global Footer component
 */
export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="gv-footer gv-footer--mockup">
      <div className="gv-footer-container">
        <div className="gv-footer-grid">
          {/* Brand & Mission */}
          <div className="gv-footer-col">
            <Link to="/" className="gv-footer-brand-logo" aria-label="Green Village Home">
              <Leaf size={20} className="gv-footer-leaf" />
              <span>Green Village</span>
            </Link>
            <p className="gv-footer-about">
              Direct-from-farm transparency, empowering sustainable agriculture and
              bringing pure nutrition to every household.
            </p>
            <div className="gv-footer-socials">
              <a href="/" className="gv-footer-social-btn" aria-label="Website">
                <Globe size={15} />
              </a>
              <a href="/#about" className="gv-footer-social-btn" aria-label="Share">
                <Share2 size={15} />
              </a>
              <a href="mailto:support@greenvillage.org" className="gv-footer-social-btn" aria-label="Contact support">
                <MessageSquare size={15} />
              </a>
            </div>
          </div>

          {/* Quick Navigation */}
          <div className="gv-footer-col">
            <h4 className="gv-footer-title">Quick Navigation</h4>
            <ul className="gv-footer-links">
              <li>
                <Link to="/products">Marketplace</Link>
              </li>
              <li>
                <a href="/#farms">Our Partner Farms</a>
              </li>
              <li>
                <a href="/#traceability">Supply Chain Traceability</a>
              </li>
              <li>
                <Link to="/categories">Seasonal Offers</Link>
              </li>
              <li>
                <a href="/#about">About Our Mission</a>
              </li>
            </ul>
          </div>

          {/* Policies & Trust */}
          <div className="gv-footer-col">
            <h4 className="gv-footer-title">Policies &amp; Trust</h4>
            <ul className="gv-footer-links">
              <li>
                <a href="/#traceability">Organic Certification</a>
              </li>
              <li>
                <a href="/#about">Privacy Policy</a>
              </li>
              <li>
                <a href="/#about">Terms of Service</a>
              </li>
              <li>
                <Link to="/profile?tab=orders">Refund &amp; Return Policy</Link>
              </li>
              <li>
                <a href="/#about">Sustainability Report</a>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div className="gv-footer-col">
            <h4 className="gv-footer-title">Contact Info</h4>
            <div className="gv-footer-contact-list">
              <div className="gv-footer-contact-item">
                <MapPin size={15} />
                <span>742 Evergreen Terrace, Agricultural District, Kochi 682001</span>
              </div>
              <a href="tel:+919876543210" className="gv-footer-contact-item">
                <Phone size={15} />
                <span>+91 (987) 654-3210</span>
              </a>
              <a href="mailto:support@greenvillage.org" className="gv-footer-contact-item">
                <Mail size={15} />
                <span>support@greenvillage.org</span>
              </a>
            </div>
          </div>
        </div>

        {/* Middle copyright row */}
        <div className="gv-footer-mid">
          <p style={{ margin: 0 }}>
            © {year} Green Village Inc. All rights reserved.
          </p>
          <div className="gv-footer-mid-links">
            <a href="/#about">Privacy</a>
            <a href="/#about">Terms</a>
            <a href="/#traceability">Security</a>
          </div>
        </div>
      </div>

      {/* Bottom slim ecosystem bar */}
      <div className="gv-footer-bottom-bar">
        <div className="gv-footer-bottom-inner">
          <span className="gv-footer-eco-brand">
            <Leaf size={14} />
            Green Village Ecosystem
          </span>
          <span>
            © {year} Green Village Inc. Direct-from-farm transparency and sustainable agriculture.
          </span>
        </div>
      </div>
    </footer>
  );
}
