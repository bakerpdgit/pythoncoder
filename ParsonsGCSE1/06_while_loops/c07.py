number = int(input("Enter a positive whole number: "))
total = 0
# start
while number > 0:
    total = total + number % 10
    number = number // 10
print("The digits add up to " + str(total))
    total = total + number // 10 #distractor
# end
