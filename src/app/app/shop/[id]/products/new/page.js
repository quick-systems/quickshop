"use client";

import { useParams } from "next/navigation";
import ProductForm from "@/components/dash/ProductForm";

export default function NewProduct() {
    const { id } = useParams();
    return <ProductForm shopId={id} />;
}
