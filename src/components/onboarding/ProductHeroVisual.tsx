import { TrendingUp, Users, Car, Clock } from "lucide-react";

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
            
            {/* Dashboard mockup content */}
            <div className="bg-background p-4 aspect-video">
              <div className="grid grid-cols-4 gap-3 mb-4">
                {/* Stat cards */}
                <div className="bg-card rounded-lg p-3 border border-border shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded-md bg-primary/10">
                      <TrendingUp className="w-3 h-3 text-primary" />
                    </div>
                    <span className="text-[10px] text-muted-foreground">Omzet</span>
                  </div>
                  <div className="text-sm font-bold">€12.450</div>
                  <div className="text-[8px] text-primary">+12.5%</div>
                </div>
                <div className="bg-card rounded-lg p-3 border border-border shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded-md bg-primary/10">
                      <Car className="w-3 h-3 text-primary" />
                    </div>
                    <span className="text-[10px] text-muted-foreground">Ritten</span>
                  </div>
                  <div className="text-sm font-bold">847</div>
                  <div className="text-[8px] text-primary">+8.2%</div>
                </div>
                <div className="bg-card rounded-lg p-3 border border-border shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded-md bg-primary/10">
                      <Users className="w-3 h-3 text-primary" />
                    </div>
                    <span className="text-[10px] text-muted-foreground">Chauffeurs</span>
                  </div>
                  <div className="text-sm font-bold">12</div>
                  <div className="text-[8px] text-muted-foreground">Actief</div>
                </div>
                <div className="bg-card rounded-lg p-3 border border-border shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded-md bg-primary/10">
                      <Clock className="w-3 h-3 text-primary" />
                    </div>
                    <span className="text-[10px] text-muted-foreground">Uren</span>
                  </div>
                  <div className="text-sm font-bold">284</div>
                  <div className="text-[8px] text-primary">Deze week</div>
                </div>
              </div>
              
              {/* Chart mockup */}
              <div className="bg-card rounded-lg p-3 border border-border h-32">
                <div className="text-[10px] text-muted-foreground mb-2">Maandelijkse omzet</div>
                <div className="flex items-end justify-between h-20 gap-1">
                  {[40, 65, 45, 80, 55, 90, 70, 85, 60, 95, 75, 100].map((height, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-gradient-to-t from-primary to-primary/60 rounded-t-sm transition-all duration-500"
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
              </div>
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
