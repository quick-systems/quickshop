"use client";

import { useParams } from "next/navigation";
import ProductForm from "@/components/dash/ProductForm";

export default function EditProduct() {
    const { id, pid } = useParams();
    return <ProductForm shopId={id} productId={pid} />;
}
