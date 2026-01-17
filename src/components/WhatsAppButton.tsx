import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const WHATSAPP_NUMBER = "32470000000"; // Replace with actual Belgian number
const DEFAULT_MESSAGE = "Hallo! Ik heb een vraag over APEX Tracker.";

const WhatsAppButton = () => {
  const handleClick = () => {
    const encodedMessage = encodeURIComponent(DEFAULT_MESSAGE);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`, "_blank");
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 group">
      {/* Tooltip */}
      <div className="absolute bottom-full right-0 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
        <div className="bg-card text-card-foreground text-sm px-3 py-2 rounded-lg shadow-lg whitespace-nowrap border border-border">
          Hulp nodig? Chat met ons!
        </div>
      </div>
      
      {/* Button with pulse animation */}
      <Button
        onClick={handleClick}
        size="lg"
        className="h-14 w-14 rounded-full bg-[#25D366] hover:bg-[#20BD5A] text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110 animate-pulse-subtle"
        aria-label="Chat via WhatsApp"
      >
        <MessageCircle className="h-6 w-6" />
      </Button>
    </div>
  );
};

export default WhatsAppButton;
