/*
	Installed from https://reactbits.dev/ts/tailwind/
*/

'use client';

import type { SpringOptions } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useMotionValue, useSpring } from "framer-motion";
import PixelBorderGlow from "@/components/PixelBorderGlow";

interface TiltedCardProps {
	imageSrc: string;
	altText?: string;
	captionText?: string;
	className?: string;
	containerHeight?: React.CSSProperties["height"];
	containerWidth?: React.CSSProperties["width"];
	imageHeight?: React.CSSProperties["height"];
	imageWidth?: React.CSSProperties["width"];
	scaleOnHover?: number;
	rotateAmplitude?: number;
	showMobileWarning?: boolean;
	showTooltip?: boolean;
	overlayContent?: React.ReactNode;
	displayOverlayContent?: boolean;
	priority?: boolean;
	showPixelBorder?: boolean;
}

const springValues: SpringOptions = {
	damping: 30,
	stiffness: 100,
	mass: 2,
};

export default function TiltedCard({
	imageSrc,
	altText = "Tilted card image",
	captionText = "",
	className,
	containerHeight = "300px",
	containerWidth = "100%",
	imageHeight = "300px",
	imageWidth = "300px",
	scaleOnHover = 1.1,
	rotateAmplitude = 14,
	showMobileWarning = true,
	showTooltip = true,
	overlayContent = null,
	displayOverlayContent = false,
	priority = false,
	showPixelBorder = false,
}: TiltedCardProps) {
	const ref = useRef<HTMLElement>(null);
	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const rotateX = useSpring(useMotionValue(0), springValues);
	const rotateY = useSpring(useMotionValue(0), springValues);
	const scale = useSpring(1, springValues);
	const opacity = useSpring(0);
	const rotateFigcaption = useSpring(0, {
		stiffness: 350,
		damping: 30,
		mass: 1,
	});

	const [lastY, setLastY] = useState(0);
	const [isHovered, setIsHovered] = useState(false);
	const finePointerRef = useRef(false);

	useEffect(() => {
		const pointerMq = window.matchMedia("(pointer: fine)");
		const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
		const sync = () => {
			finePointerRef.current = pointerMq.matches && !motionMq.matches;
		};
		sync();
		pointerMq.addEventListener("change", sync);
		motionMq.addEventListener("change", sync);
		return () => {
			pointerMq.removeEventListener("change", sync);
			motionMq.removeEventListener("change", sync);
		};
	}, []);

	function handleMouse(e: React.MouseEvent<HTMLElement>) {
		if (!ref.current || !finePointerRef.current) return;

		const rect = ref.current.getBoundingClientRect();
		const offsetX = e.clientX - rect.left - rect.width / 2;
		const offsetY = e.clientY - rect.top - rect.height / 2;

		const rotationX = (offsetY / (rect.height / 2)) * -rotateAmplitude;
		const rotationY = (offsetX / (rect.width / 2)) * rotateAmplitude;

		rotateX.set(rotationX);
		rotateY.set(rotationY);

		x.set(e.clientX - rect.left);
		y.set(e.clientY - rect.top);

		const velocityY = offsetY - lastY;
		rotateFigcaption.set(-velocityY * 0.6);
		setLastY(offsetY);
	}

	function handleMouseEnter() {
		if (!finePointerRef.current) return;
		setIsHovered(true);
		scale.set(scaleOnHover);
		opacity.set(1);
	}

	function handleMouseLeave() {
		setIsHovered(false);
		opacity.set(0);
		scale.set(1);
		rotateX.set(0);
		rotateY.set(0);
		rotateFigcaption.set(0);
	}

	return (
		<figure
			ref={ref}
			className={`relative [perspective:800px] touch-pan-y flex flex-col items-center justify-center ${
				className || "w-full h-full"
			}`}
			style={
				className
					? undefined
					: {
							height: containerHeight,
							width: containerWidth,
					  }
			}
			onMouseMove={handleMouse}
			onMouseEnter={handleMouseEnter}
			onMouseLeave={handleMouseLeave}
		>
			{showMobileWarning && (
				<div className="absolute top-4 text-center text-sm block sm:hidden">
					This effect is not optimized for mobile. Check on desktop.
				</div>
			)}

			<motion.div
				className={`relative w-full h-full [transform-style:preserve-3d] ${
					showPixelBorder
						? `rounded-[18px] ring-1 ring-cyan-400/25 transition-shadow duration-300 ${
								isHovered
									? "shadow-[0_0_32px_rgba(34,211,238,0.24)]"
									: "shadow-[0_0_22px_rgba(34,211,238,0.12)]"
						  }`
						: ""
				}`}
				style={{
					...(className
						? {}
						: {
								width: imageWidth,
								height: imageHeight,
						  }),
					rotateX,
					rotateY,
					scale,
				}}
			>
				<Image
					src={imageSrc}
					alt={altText}
					fill
					sizes="(max-width: 640px) 280px, (max-width: 1024px) 320px, 380px"
					priority={priority}
					className={`object-cover [transform:translateZ(0)] ${
						showPixelBorder ? "rounded-[18px]" : "rounded-[15px]"
					}`}
				/>

				{showPixelBorder && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-0 z-[1] overflow-hidden rounded-[18px]"
					>
						<div className="absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-t from-[#06080a]/85 via-[#06080a]/25 to-transparent" />
						<div className="absolute inset-0 rounded-[18px] shadow-[inset_0_0_24px_rgba(6,8,10,0.65)] ring-1 ring-inset ring-white/10" />
					</div>
				)}

				{showPixelBorder && (
					<PixelBorderGlow isHovered={isHovered} borderRadius={18} />
				)}

				{displayOverlayContent && overlayContent && (
					<motion.div className="absolute top-0 left-0 z-[2] will-change-transform [transform:translateZ(30px)]">
						{overlayContent}
					</motion.div>
				)}
			</motion.div>

			{showTooltip && (
				<motion.figcaption
					className="pointer-events-none absolute left-0 top-0 rounded-[4px] bg-white px-[10px] py-[4px] text-[10px] text-[#2d2d2d] opacity-0 z-[3] hidden sm:block"
					style={{
						x,
						y,
						opacity,
						rotate: rotateFigcaption,
					}}
				>
					{captionText}
				</motion.figcaption>
			)}
		</figure>
	);
}
