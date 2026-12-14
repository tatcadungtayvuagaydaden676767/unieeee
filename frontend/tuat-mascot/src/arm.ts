// Both sides share this skeleton in local coordinates, reflected by the SVG.
export const shoulder = { x: 242, y: 338 };
export const upperLength = 77;
export const lowerLength = 54;

// The wrist is fixed in the forearm's local SVG space. Only the elbow moves.
export function elbowAt(degrees: number) {
    const angle = (degrees * Math.PI) / 180;
    return {
        x: shoulder.x - upperLength * Math.sin(angle),
        y: shoulder.y + upperLength * Math.cos(angle),
    };
}
