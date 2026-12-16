import os
from PIL import Image, ImageDraw

BG_COLOR = (2, 6, 23, 255)        # Deep Tactical Slate (#020617)
EMERALD = (16, 185, 129, 255)     # Radar Green (#10B981)
EMERALD_DIM = (6, 78, 59, 255)    # Dark Radar Ring (#064E3B)
AMBER = (245, 158, 11, 255)       # Tactical Amber (#F59E0B)
WHITE = (248, 250, 252, 255)

def draw_emblem(size, transparent_bg=False):
    bg = (0, 0, 0, 0) if transparent_bg else BG_COLOR
    img = Image.new("RGBA", (size, size), bg)
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2

    # Safe zone radius (keeps icon uncropped on all Android launchers)
    r_outer = int(size * 0.32)
    r_mid = int(size * 0.23)
    r_inner = int(size * 0.14)

    # Radar Sweep & Concentric Rings
    draw.pieslice([cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer],
                  start=225, end=315, fill=(16, 185, 129, 45))
    draw.ellipse([cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer],
                 outline=EMERALD, width=max(4, size // 120))
    draw.ellipse([cx - r_mid, cy - r_mid, cx + r_mid, cy + r_mid],
                 outline=EMERALD_DIM, width=max(3, size // 160))
    draw.ellipse([cx - r_inner, cy - r_inner, cx + r_inner, cy + r_inner],
                 outline=EMERALD_DIM, width=max(2, size // 200))

    # Crosshair Lines
    tick = int(size * 0.03)
    draw.line([cx - r_outer - tick, cy, cx + r_outer + tick, cy], fill=EMERALD_DIM, width=max(2, size // 220))
    draw.line([cx, cy - r_outer - tick, cx, cy + r_outer + tick], fill=EMERALD_DIM, width=max(2, size // 220))

    # Stylized Hawk / Falcon Silhouette (Baaz)
    s = size / 1024.0
    left_wing = [
        (cx - int(18*s), cy + int(10*s)),
        (cx - int(240*s), cy - int(115*s)),
        (cx - int(170*s), cy + int(25*s)),
        (cx - int(210*s), cy + int(55*s)),
        (cx - int(75*s), cy + int(75*s)),
    ]
    right_wing = [
        (cx + int(18*s), cy + int(10*s)),
        (cx + int(240*s), cy - int(115*s)),
        (cx + int(170*s), cy + int(25*s)),
        (cx + int(210*s), cy + int(55*s)),
        (cx + int(75*s), cy + int(75*s)),
    ]
    body = [
        (cx, cy - int(95*s)),
        (cx + int(34*s), cy - int(20*s)),
        (cx + int(22*s), cy + int(125*s)),
        (cx, cy + int(165*s)),
        (cx - int(22*s), cy + int(125*s)),
        (cx - int(34*s), cy - int(20*s)),
    ]
    draw.polygon(left_wing, fill=WHITE)
    draw.polygon(right_wing, fill=WHITE)
    draw.polygon(body, fill=EMERALD)

    # Tactical Target Dot
    dot_r = max(6, int(12 * s))
    draw.ellipse([cx - dot_r, cy - int(45*s) - dot_r, cx + dot_r, cy - int(45*s) + dot_r], fill=AMBER)

    return img

# 1. App Icons (1024x1024)
icon_full = draw_emblem(1024, transparent_bg=False)
icon_fg = draw_emblem(1024, transparent_bg=True)
icon_bg = Image.new("RGBA", (1024, 1024), BG_COLOR)

icon_full.save("assets/icon-only.png")
icon_fg.save("assets/icon-foreground.png")
icon_bg.save("assets/icon-background.png")
icon_full.resize((512, 512), Image.LANCZOS).save("public/icon-512.png")

# 2. Splash Screens (2732x2732)
splash = Image.new("RGBA", (2732, 2732), BG_COLOR)
emblem_splash = draw_emblem(960, transparent_bg=True)
offset = (2732 - 960) // 2
splash.paste(emblem_splash, (offset, offset), emblem_splash)
splash.save("assets/splash.png")
splash.save("assets/splash-dark.png")

print("Assets generated successfully!")
