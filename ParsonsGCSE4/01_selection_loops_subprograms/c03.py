# Unit converter
# Subprograms
# start
def kmToMiles(km):
    return (km * 0.621)
    return (km / 0.621) #distractor
# end
def kgToPounds(kg):
    return (kg * 2.205)
# Main program
choice = ""
# start
while choice != "3":
    print("1. Kilometres to miles")
    print("2. Kilograms to pounds")
    print("3. Quit")
    choice = input("Choose 1, 2 or 3: ")
while choice == "3": #distractor
# end
    # Carry out the choice
# start
    if choice == "1":
        km = float(input("Kilometres: "))
        print("{:.2f} miles".format(kmToMiles(km)))
    elif choice == "2":
        kg = float(input("Kilograms: "))
        print("{:.2f} pounds".format(kgToPounds(kg)))
    elif choice != "3":
        print("Invalid choice")
    else: #distractor
# end
print("Goodbye")
