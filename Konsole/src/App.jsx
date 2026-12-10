
import React from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    Outlet
} from "react-router-dom";

import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";

import Home from "./Pages/Home";
import About from "./Pages/About";
import Insights from "./Pages/Insight";
import Contact from "./Pages/Contact";

import ScrollToTop from "./components/ScrollToTop";
import TopupButton from "./components/TopupButton";

import { HiringPopupProvider } from "./components/HiringForm/HiringPopup";

import MobileMarketing from "./components/Services/MobileMarketing";
import ContentCreation from "./components/Services/ContentCreation";
import VideoProduction from "./components/Services/VideoProduction";
import MemeAndMarketing from "./components/Services/MemeAndMarketing";
import GovernmentProjects from "./components/Services/GovernmentProjects";
import PoliticalIntelligence from "./components/Services/PoliticalIntelligence";
import DigitalMedia from "./components/Services/DigitalMedia";
import InfluencerPartnership from "./components/Services/InfluencerPartnership";
import ORM from "./components/Services/ORM";

import OurTeam from "./components/Team/OurTeam";
import Hiring from "./components/Hiring/Hiring";
import OurManagement from "./components/Management/ManagementTeam";
import OurGroupCompanies from "./components/OurCompanies/OurGroupCompanies";

import AdminBlog from "./Pages/AdminBlog";
import AdminLogin from "./Pages/AdminLogin";
import ChangePassword from "./Pages/ChangePassword";

import ProtectedRoute from "./components/ProtectedRoute";

import BlogPage from "./Pages/BlogPage";
import HeroEditor from "./Pages/HeroEditor";
import NotFound from "./Pages/NotFound";
import RouteSeo from "./seo/RouteSeo";

const App = () => {
    return (
        <BrowserRouter>
            <ScrollToTop />
            <RouteSeo />
            <TopupButton />

            <HiringPopupProvider>
                <Routes>

                    {/* WEBSITE ROUTES */}
                    <Route element={<><Navbar /><Outlet /><Footer /></>}>

                        <Route path="/" element={<Home />} />
                        <Route path="/about" element={<About />} />

                        <Route path="/services/memeandmomentmarketing" element={<MemeAndMarketing />} />
                        <Route path="/services/contentcreation" element={<ContentCreation />} />
                        <Route path="/services/governmentprojects" element={<GovernmentProjects />} />
                        <Route path="/services/digitalpr" element={<DigitalMedia />} />
                        <Route path="/services/mobilemarketing" element={<MobileMarketing />} />
                        <Route path="/services/politicalintelligence" element={<PoliticalIntelligence />} />
                        <Route path="/services/influencerpartnership" element={<InfluencerPartnership />} />
                        <Route path="/services/orm" element={<ORM />} />

                        <Route path="/insights" element={<Insights />} />
                        <Route path="/contact" element={<Contact />} />
                        <Route path="/ourteam" element={<OurTeam />} />
                        <Route path="/blogs" element={<BlogPage />} />
                        <Route path="/blogs/:slug" element={<BlogPage />} />
                        <Route path="/ourmanagement" element={<OurManagement />} />
                        <Route path="/hiring" element={<Hiring />} />
                        <Route path="/ourgroupcompanies" element={<OurGroupCompanies />} />
                        <Route path="*" element={<NotFound />} />

                    </Route>

                    {/* PUBLIC ADMIN LOGIN ROUTES */}
                    <Route path="/admin" element={<AdminLogin />} />
                    <Route path="/admin/login" element={<Navigate to="/admin" replace />} />

                    {/* PROTECTED ADMIN ROUTES */}



                    <Route element={<ProtectedRoute />}>
                        <Route path="/admin/dashboard" element={<AdminBlog />} />
                        <Route path="/admin/changepassword" element={<ChangePassword />} />
                        <Route path="/admin/hero" element={<HeroEditor />} />
                    </Route>

                    {/* Unknown URLs show the 404 page (inside the website layout above) */}

                </Routes>
            </HiringPopupProvider>
        </BrowserRouter>
    );
};

export default App;
