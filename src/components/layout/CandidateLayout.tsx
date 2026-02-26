import React from "react";
import { Outlet } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "../ui/sidebar";
import { CandidateSidebar } from "../candidate/CandidateSidebar";
import { CandidateHeader } from "../candidate/CandidateHeader";

const CandidateLayout: React.FC = () => {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <CandidateSidebar />
        <SidebarInset className="flex flex-col">
          <CandidateHeader />
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
};

export default CandidateLayout;
