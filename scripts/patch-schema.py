#!/usr/bin/env python3
"""Patch Prisma schema: add matching relation names to back-relations,
remove orphan back-relations with no FK side."""
import re

PATH = "/home/z/my-project/autoparts/prisma/schema.prisma"
src = open(PATH).read()

def field_block(model_name: str) -> str:
    m = re.search(rf"^model {model_name} \{{(.*?)^\}}", src, re.S | re.M)
    return m.group(1)

repls = [
    # Province
    ('  users     User[]\n', '  users     User[] @relation("UserProvince")\n'),
    ('  sellers   SellerProfile[]\n  yards     BreakingYardProfile[]\n  mechanics MechanicProfile[]\n  garages   GarageProfile[]\n',
     '  sellers   SellerProfile[]     @relation("SellerProvince")\n  yards     BreakingYardProfile[] @relation("YardProvince")\n  mechanics MechanicProfile[]     @relation("MechProvince")\n  garages   GarageProfile[]      @relation("GarageProvince")\n'),
    # District
    ('  sellers   SellerProfile[]\n  yards     BreakingYardProfile[]\n  mechanics MechanicProfile[]\n  garages   GarageProfile[]\n  products  Product[]\n  requests  PartsRequest[]\n\n  @@unique([name, provinceId])',
     '  sellers   SellerProfile[]     @relation("SellerDistrict")\n  yards     BreakingYardProfile[] @relation("YardDistrict")\n  mechanics MechanicProfile[]     @relation("MechDistrict")\n  garages   GarageProfile[]      @relation("GarageDistrict")\n\n  @@unique([name, provinceId])'),
    # Town
    ('  users     User[]\n  sellers   SellerProfile[]\n  yards     BreakingYardProfile[]\n  mechanics MechanicProfile[]\n  garages   GarageProfile[]\n  products  Product[]\n  requests  PartsRequest[]\n  fleets    FleetProfile[]\n  bookings  Booking[]\n',
     '  users     User[]               @relation("UserTown")\n  sellers   SellerProfile[]     @relation("SellerTown")\n  yards     BreakingYardProfile[] @relation("YardTown")\n  mechanics MechanicProfile[]     @relation("MechTown")\n  garages   GarageProfile[]      @relation("GarageTown")\n  products  Product[]\n  requests  PartsRequest[]\n  fleets    FleetProfile[]       @relation("FleetTown")\n  bookings  Booking[]\n'),
]
for old, new in repls:
    if old not in src:
        raise SystemExit(f"NOT FOUND: {old[:60]!r}")
    src = src.replace(old, new, 1)

# Remove orphan Province.requests and District.requests (no FK side exists)
src = src.replace('  products  Product[]\n  requests  PartsRequest[]\n}', '  products  Product[]\n}', 1)
src = src.replace('  products  Product[]\n  requests  PartsRequest[]\n\n  @@unique([name, provinceId])',
                  '  products  Product[]\n\n  @@unique([name, provinceId])', 1)

open(PATH, "w").write(src)
print("patched OK")
