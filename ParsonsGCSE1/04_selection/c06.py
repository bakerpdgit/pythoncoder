age = int(input("Enter your age: "))
day = input("Enter the day: ").lower()
price = 12
# start
if age < 5 or age >= 65:
    price = 0
elif day == "tuesday":
    price = price / 2
if age < 5 and age >= 65: #distractor
elif day == "Tuesday": #distractor
# end
print("Ticket price: £{:.2f}".format(price))
