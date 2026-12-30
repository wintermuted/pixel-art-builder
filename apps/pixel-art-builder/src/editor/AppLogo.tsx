import logo from '../assets/brand/logo.svg';

/**
 * Shows the Pixel Art Builder pixel heart beside the page heading. It's decorative: the heading
 * next to it already names the app, so screen readers skip it.
 */
export default function AppLogo(): React.JSX.Element {
  return <img className="pixel-logo" src={logo} alt="" width={32} height={32} />;
}
