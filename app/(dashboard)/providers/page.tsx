
"use client";

import { useState } from "react";
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  MoreHorizontal,
  BookOpen,
} from "lucide-react";

const providers = [
  {
    id: "PRV001",
    name: "Tech Academy",
    contactPerson: "Rahul Kumar",
    email: "contact@techacademy.com",
    phone: "+91 9876543210",
    courses: 4,
    status: "Active",
  },
  {
    id: "PRV002",
    name: "Digital Skills Institute",
    contactPerson: "Anjali Menon",
    email: "info@digitalskills.com",
    phone: "+91 9876543211",
    courses: 3,
    status: "Active",
  },
  {
    id: "PRV003",
    name: "Creative Learning Hub",
    contactPerson: "Arun Raj",
    email: "hello@creativehub.com",
    phone: "+91 9876543212",
    courses: 2,
    status: "Inactive",
  },
];

export default function ProvidersPage() {
  const [search, setSearch] = useState("");

  const filteredProviders = providers.filter((provider) =>
    `${provider.name} ${provider.contactPerson}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Course Providers
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage training partners and course providers.
          </p>
        </div>

        <button className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700">
          <Plus size={18} />
          Add Provider
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <Building2 className="mb-3 text-blue-600" size={22} />
          <p className="text-sm text-gray-500">Total Providers</p>
          <h2 className="mt-1 text-2xl font-bold">8</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <Building2 className="mb-3 text-green-600" size={22} />
          <p className="text-sm text-gray-500">Active Providers</p>
          <h2 className="mt-1 text-2xl font-bold">6</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <BookOpen className="mb-3 text-purple-600" size={22} />
          <p className="text-sm text-gray-500">Partner Courses</p>
          <h2 className="mt-1 text-2xl font-bold">18</h2>
        </div>
      </div>

      <div className="rounded-xl border bg-white">
        <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-center">
          <h2 className="font-semibold text-gray-900">
            Provider Directory
          </h2>

          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search providers..."
              className="w-full rounded-lg border py-2 pl-10 pr-4 text-sm outline-none focus:border-blue-500 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="px-5 py-3 font-medium">Provider</th>
                <th className="px-5 py-3 font-medium">Contact Person</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Phone</th>
                <th className="px-5 py-3 font-medium">Courses</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {filteredProviders.map((provider) => (
                <tr key={provider.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4 font-medium text-gray-900">
                    {provider.name}
                    <p className="mt-1 text-xs text-gray-400">
                      {provider.id}
                    </p>
                  </td>

                  <td className="px-5 py-4 text-gray-700">
                    {provider.contactPerson}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    <span className="flex items-center gap-2">
                      <Mail size={15} />
                      {provider.email}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    <span className="flex items-center gap-2">
                      <Phone size={15} />
                      {provider.phone}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-gray-700">
                    {provider.courses}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        provider.status === "Active"
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {provider.status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <button className="rounded-lg p-2 hover:bg-gray-100">
                      <MoreHorizontal size={18} />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredProviders.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No providers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
