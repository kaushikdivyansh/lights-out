"""
Dimensions of a 2026 F1 car, taken from the FIA 2026 Formula 1 Technical
Regulations (Section C, Issue 20, 5 August 2026) and Pirelli's 2026 tyre sizes.
Article numbers are noted next to each value; "RV-" names are the reference
volumes in Appendix C2, which give the bodywork envelopes as coordinate polygons.

The regulations measure X rearwards from three planes: XF (front axle), XR (rear
axle) and XC (rear of the cockpit). Our build frame is +X forward, +Y to the
car's left, +Z up, in metres, so the helpers below convert their millimetres.
Z is measured from the reference plane (the underside of the floor); the
whole sprung car then sits on its ride height with a little rake (see RAKE).

The regulations give maximum envelopes. Real cars fill most of them but not
all, so where we draw inside an envelope the code says so.
"""

import math

# C2.3.1: nothing except tyres and rims more than 950 mm from the centreline.
HALF_WIDTH = 0.95

# C2.3.3: wheelbase at most 3400 mm. XF_AXLE is the front axle, XR_AXLE the rear.
XF_AXLE = 1.55
XR_AXLE = XF_AXLE - 3.40

# C2.3.4: the front of the survival cell (XA) is 0-150 mm ahead of the front axle.
XA = XF_AXLE + 0.075

# C2.3.5: rear of the cockpit (XC) is 1830-2030 mm behind XA.
XC_PLANE = XA - 1.93


def fx(mm):
    """XF coordinate (mm, positive rearwards) to build-frame X."""
    return XF_AXLE - mm / 1000


def rx(mm):
    """XR coordinate (mm, positive rearwards) to build-frame X."""
    return XR_AXLE - mm / 1000


def cx(mm):
    """XC coordinate (mm, positive rearwards) to build-frame X."""
    return XC_PLANE - mm / 1000


def m(mm):
    return mm / 1000


# --- tyres and wheels ---
# Pirelli 2026: 18-inch, front 280 mm wide and 705 mm tall, rear 375 mm and 710 mm
# (25 mm and 30 mm narrower than 2025, and 10-15 mm smaller in diameter).
TYRE_R_FRONT = 0.705 / 2
TYRE_R_REAR = 0.710 / 2
TYRE_W_FRONT = 0.280
TYRE_W_REAR = 0.375
# C10.7.2: rim diameter 462.5-463 mm, lip outer diameter 496 mm.
RIM_R = 0.4628 / 2
RIM_LIP_R = 0.496 / 2
# C10.7.5: every wheel carries an annular composite disc over its outer face,
# reaching to within 2 mm of the rim. The 2025 full covers are gone, so the
# centre is open and the spokes show; inner radius approx, from 2026 photos.
WHEEL_DISC_INNER_R = 0.172

# --- ride height and rake ---
# C10.x (wheel coordinate system): wheel centres sit 290-320 mm above the reference
# plane at the front and 225-285 mm at the rear. With the tyre radii above, the
# floor sits 47.5 mm off the ground at the front axle and 100 mm at the rear.
WHEEL_Z_FRONT = m(305)
WHEEL_Z_REAR = m(255)
RIDE_FRONT = TYRE_R_FRONT - WHEEL_Z_FRONT
RIDE_REAR = TYRE_R_REAR - WHEEL_Z_REAR
RAKE = math.atan2(RIDE_REAR - RIDE_FRONT, XF_AXLE - XR_AXLE)

# --- nose and survival cell ---
# RS-NOSE (plan at Z=0): tip 1200 mm ahead of the front axle, 200 mm wide there,
# 268 mm at XC-2030 and 380 mm at XC-1330.
NOSE_TIP_X = fx(-1200)
# RV-BODY-FRONT: the nose's top may rise from Z=220 at the tip to Z=550 at XA
# (the camera plane), and its underside must stay above Z=125 near the tip.
# RV-CH-FRONT-MIN (C13): the cell's minimum section grows from 268 x 300 mm at
# XC-2030 to 490 x 415 mm at XC-875.
# RV-BODY-FRONT 12.9: the cell may widen to 800 mm beside the cockpit (XC-400 to XC+75).

# --- cockpit, halo, mirrors ---
# C12.4.2: halo front fixing at XC-975, Z=660; rear mounts on the plane Z=695.
HALO_FRONT = (cx(-975), m(660))
HALO_REAR_Z = m(695)
# RV-MIRROR-BODY: XC-830 to XC-650, Y 470-680 mm, Z 640-720 mm (a swept parallelogram).
# RV-MIRROR-ISTAY / RSTAY: inner stay to the chassis, rear stay down to the sidepod.
# RV-ROLL-HOOP: XC 0 to 320, Y up to 170, Z 680-970.

# --- sidepods and engine cover ---
# RV-SIDEPOD: inlet zone from XF+900 at Y=275 swept back to XF+1200 at Y=715, Z 125-600.
# RV-EC: sidepods up to Y=715 back to XR-1500, tapering to Y=575 at XR-500, with a
# top that falls from Z=600 at XC to Z=350 at XR-50.
# RS-EC (Y=0): spine from Z=967 at XC+320 down to Z=570 at XR-53, shark fin to Z~850.

# --- floor ---
# RV-FLOOR-BODY 4.9: floor 770 mm half width at XF+1100, 700 mm at XR-335, then
# 365 mm back to the diffuser exit at XR+300.
# RV-FLOOR-FOOT / BOARD: the front corners reach Y=890, with vertical floor boards
# (new for 2026) between XF+650 and XF+1350, up to Z=325.
# 4.11: tunnel roof at Z=75 from XF+1775 to XR-600, rising to Z=250 at the diffuser exit.
# RV-PLANK: XF+430 to XR-350, up to 250 mm wide, 10 mm deep.
FLOOR_HALF_WIDTH = m(770)
DIFFUSER_EXIT_Z = m(250)

# --- front wing (C3.10) ---
# RS-FW-PROFILES: leading edge from XF-1225 on the centreline to XF-1000 at Y=675;
# trailing edge from XF-850 to XF-700. RV-FW-PROFILES front view: underside at
# Z=60 in the middle rising to 115 at the tip; top up to Z=300.
FW_ELEMENTS = 3  # C3.10.1: up to three elements, 5-15 mm apart
FW_SLOT_GAP = 0.01
FW_HALF_SPAN = m(675)
# RS-FWEP-SIDE (Y=700) and RS-FWEP-TOP: endplate side outline and its outward sweep to Y=895.
FW_ENDPLATE_T = 0.012  # C3.10.6(f): at least 10 mm thick
# RV-FW-PYLON: twin pylons between Y=50 and 150, XF-1200 to XF-950.
FW_PYLON_T = 0.03  # C3.10.7: at most 35 mm thick

# --- rear wing (C3.11) ---
# RV-RW-PROFILES: XR+165 to XR+630, Y up to 575, Z up to 880; the underside rises
# from Z=725 inboard of Y=150 to Z=785 at the tip (a spoon shape).
RW_HALF_SPAN = m(575)
RW_SLOT_GAP = 0.01  # C3.11.1: 8-12 mm
# RV-RWEP-BODY: endplates run from Y=535-575 at the top and curve in to Y=345-375
# at Z=250-425, where the brace joins them.
# RV-RW-BRACE: XR+375 to XR+625, Y up to 375, Z 310-350 (replaces the beam wing).
# RV-RW-PYLON: twin pylons between Y=50 and 110, under 25 mm thick (C3.11.4).
RW_PYLON_T = 0.022
RW_SEPARATOR_PAIRS = 3  # C3.11.7(b): three to five pairs

# --- tail ---
# RV-TAILPIPE (C3.9.2): one exhaust, XR-55 to XR+400, Y up to 75, Z 350-550;
# 90-130 mm bore over its last 370 mm, exiting 390-400 mm behind the rear axle.
EXHAUST_EXIT_X = rx(395)
EXHAUST_Z = m(450)
EXHAUST_BORE = 0.11
# RV-TAIL: crash structure to XDIF+760, Z 175-380 at its rear, tapering to 120 mm wide.
# C3.5.8 / RV-FLOOR-WINGLET: a floor winglet pivoting about [XR+295, Z=200].
FLOOR_WINGLET = (rx(295), m(200))
