import managerDashboard from "@/assets/manager-dashboard-screenshot.png";

const ProductHeroVisual = () => {
  return (
    <div className="relative w-full max-w-4xl mx-auto mt-12">
      {/* Laptop Frame */}
      <div className="relative">
        {/* Screen bezel */}
        <div className="bg-gradient-to-b from-muted/80 to-muted rounded-t-2xl p-2 shadow-2xl">
          {/* Browser chrome */}
          <div className="bg-card rounded-t-lg overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b border-border">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-destructive/60" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
                <div className="w-3 h-3 rounded-full bg-primary/60" />
              </div>
              <div className="flex-1 mx-4">
                <div className="bg-background rounded-md px-3 py-1 text-xs text-muted-foreground flex items-center gap-2 max-w-xs mx-auto">
                  <div className="w-3 h-3 rounded-full bg-primary/20" />
                  manager.apextracker.be
                </div>
              </div>
            </div>
            
            {/* Dashboard screenshot */}
            <div className="bg-background">
              <img 
                src={managerDashboard} 
                alt="APEX Tracker Manager Dashboard" 
                className="w-full h-auto"
              />
            </div>
          </div>
        </div>
        
        {/* Laptop base */}
        <div className="h-4 bg-gradient-to-b from-muted to-muted/60 rounded-b-lg mx-8" />
        <div className="h-2 bg-muted/40 rounded-b-2xl mx-16" />
      </div>
      
      {/* Floating elements for depth */}
      <div className="absolute -top-4 -left-4 w-24 h-24 bg-primary/10 rounded-full blur-3xl animate-float" />
      <div className="absolute -bottom-4 -right-4 w-32 h-32 bg-primary/5 rounded-full blur-3xl animate-float-delayed" />
    </div>
  );
};

export default ProductHeroVisual;
