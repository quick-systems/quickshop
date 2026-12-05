import WelcomePage from "./WelcomePage";

export default async function Page({ params }) {
    const { type } = await params;
    return <WelcomePage type={type} />;
}
