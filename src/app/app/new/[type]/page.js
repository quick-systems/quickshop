import WelcomePage from "./WelcomePage";

export default function Page({ params }) {
    const { type } = params;
    return <WelcomePage type={type} />;
}
